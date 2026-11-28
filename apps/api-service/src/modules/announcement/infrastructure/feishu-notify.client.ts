import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import axios, { type AxiosError } from "axios";
import type { FeishuBroadcastResult, FeishuNotifyPort } from "../domain/feishu-notify.ports";

const FEISHU_TOKEN_URL = "https://open.feishu.cn/open-apis/auth/v3/tenant_access_token/internal";
const FEISHU_MESSAGE_URL = "https://open.feishu.cn/open-apis/im/v1/messages";
const FEISHU_API_TIMEOUT_MS = 10_000;
const TOKEN_REFRESH_BUFFER_MS = 7_000_000;
// 飞书对同一用户约 5 QPS；并发 5 批不同用户，避免打满
const BROADCAST_CONCURRENCY = 5;
/** 库内 open_id 来自通讯录同步应用，对通知应用无效；统一用 union_id */
const RECEIVE_ID_TYPE = "union_id";
/** 应用未开通 im 发消息权限时切换备用应用（码值见 PERMISSION_ERROR_CODE） */
const PERMISSION_ERROR_CODE = 99991672;

interface FeishuTextContent {
  text: string;
}

interface FeishuCredential {
  appId: string;
  appSecret: string;
  label: string;
}

interface TokenCacheEntry {
  token: string;
  expiresAt: number;
}

/**
 * 行政公告飞书全员广播：优先 FEISHU_NOTIFY_APP，
 * 若该应用未开通 im 权限则回退 FEISHU_BUSINESS_APP（已验证可发私聊）。
 * 站内通知为发布主路径；飞书失败只记日志，不回滚已写入的站内信。
 */
@Injectable()
export class FeishuNotifyClient implements FeishuNotifyPort {
  private readonly logger = new Logger(FeishuNotifyClient.name);
  private readonly primary: FeishuCredential;
  private readonly fallback: FeishuCredential | null;
  private readonly tokenCache = new Map<string, TokenCacheEntry>();
  /**  primary 因权限失败后，本进程内直接走 fallback，避免每人重复踩权限错误 */
  private primaryPermissionDenied = false;

  constructor(private readonly config: ConfigService) {
    this.primary = {
      appId: this.config.get<string>("FEISHU_NOTIFY_APP_ID") ?? "",
      appSecret: this.config.get<string>("FEISHU_NOTIFY_APP_SECRET") ?? "",
      label: "notify",
    };
    const fallbackId = this.config.get<string>("FEISHU_BUSINESS_APP_ID") ?? "";
    const fallbackSecret = this.config.get<string>("FEISHU_BUSINESS_APP_SECRET") ?? "";
    this.fallback =
      fallbackId && fallbackSecret ? { appId: fallbackId, appSecret: fallbackSecret, label: "business" } : null;
    this.logger.log(
      `FeishuNotifyClient initialized: primary=${this.primary.appId || "empty"}/${
        this.primary.appSecret ? "***" : "empty"
      }, fallback=${this.fallback?.appId || "none"}`
    );
  }

  async broadcast(unionIds: string[], title: string, content: string): Promise<FeishuBroadcastResult> {
    const targets = unionIds.filter((id) => id.trim().length > 0);
    if (targets.length === 0) return { sent: 0, failed: 0 };
    if (!this.primary.appId || !this.primary.appSecret) {
      if (!this.fallback) {
        this.logger.warn("FEISHU_NOTIFY/BUSINESS app not configured, skip feishu broadcast");
        return { sent: 0, failed: targets.length };
      }
    }

    const text = `${title}\n\n${content}`;
    let sent = 0;
    let failed = 0;
    let index = 0;

    const workers = Array.from({ length: Math.min(BROADCAST_CONCURRENCY, targets.length) }, async () => {
      while (index < targets.length) {
        const current = index;
        index += 1;
        const unionId = targets[current];
        if (unionId === undefined) continue;
        try {
          await this.sendWithFallback(unionId, text);
          sent += 1;
        } catch (error) {
          failed += 1;
          this.logger.error(
            `feishu broadcast failed for unionId=${unionId}: ${error instanceof Error ? error.message : String(error)}`
          );
        }
      }
    });
    await Promise.all(workers);
    this.logger.log(`feishu broadcast done: sent=${sent}, failed=${failed}, total=${targets.length}`);
    return { sent, failed };
  }

  private async sendWithFallback(unionId: string, text: string): Promise<void> {
    const trySend = async (cred: FeishuCredential): Promise<void> => {
      const token = await this.getTenantAccessToken(cred);
      await this.sendText(cred, token, unionId, text);
    };

    if (!this.primaryPermissionDenied && this.primary.appId && this.primary.appSecret) {
      try {
        await trySend(this.primary);
        return;
      } catch (error) {
        if (this.isPermissionError(error)) {
          this.primaryPermissionDenied = true;
          this.logger.warn(
            `primary app ${this.primary.appId} lacks im permission (${PERMISSION_ERROR_CODE}), fallback to business app`
          );
        } else {
          throw error;
        }
      }
    }

    if (this.fallback) {
      await trySend(this.fallback);
      return;
    }
    throw new Error("no feishu credential available for broadcast");
  }

  private isPermissionError(error: unknown): boolean {
    if (axios.isAxiosError(error)) {
      const data = error.response?.data as { code?: number } | undefined;
      return data?.code === PERMISSION_ERROR_CODE;
    }
    return error instanceof Error && error.message.includes(String(PERMISSION_ERROR_CODE));
  }

  private async sendText(cred: FeishuCredential, token: string, unionId: string, text: string): Promise<void> {
    try {
      const res = await axios.post(
        FEISHU_MESSAGE_URL,
        {
          receive_id: unionId,
          msg_type: "text",
          content: JSON.stringify({ text } satisfies FeishuTextContent),
        },
        {
          headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
          timeout: FEISHU_API_TIMEOUT_MS,
          params: { receive_id_type: RECEIVE_ID_TYPE },
        }
      );
      const payload = res.data as { code?: number; msg?: string };
      if (payload.code !== 0) {
        const err = new Error(`feishu im error: code=${payload.code}, msg=${payload.msg}`) as Error & {
          feishuCode?: number;
        };
        err.feishuCode = payload.code;
        throw err;
      }
    } catch (error) {
      if (axios.isAxiosError(error)) {
        const axiosError = error as AxiosError<{ code?: number; msg?: string }>;
        const feishuCode = axiosError.response?.data?.code;
        this.logger.error(
          `feishu im request failed app=${cred.label}: ${axiosError.response?.status} ${JSON.stringify(
            axiosError.response?.data
          )}`
        );
        if (feishuCode === PERMISSION_ERROR_CODE) {
          const permErr = new Error(`feishu permission denied code=${feishuCode}`) as Error & {
            feishuCode?: number;
          };
          permErr.feishuCode = feishuCode;
          throw permErr;
        }
      }
      throw error;
    }
  }

  private async getTenantAccessToken(cred: FeishuCredential): Promise<string> {
    const cached = this.tokenCache.get(cred.appId);
    if (cached && Date.now() < cached.expiresAt) return cached.token;

    const res = await axios.post(
      FEISHU_TOKEN_URL,
      { app_id: cred.appId, app_secret: cred.appSecret },
      { headers: { "Content-Type": "application/json" }, timeout: FEISHU_API_TIMEOUT_MS }
    );
    const body = res.data as { tenant_access_token?: string; code: number; msg: string };
    if (body.code !== 0 || !body.tenant_access_token) {
      throw new Error(`Failed to get tenant_access_token for ${cred.label}: ${body.msg}`);
    }
    this.tokenCache.set(cred.appId, {
      token: body.tenant_access_token,
      expiresAt: Date.now() + TOKEN_REFRESH_BUFFER_MS,
    });
    return body.tenant_access_token;
  }
}
