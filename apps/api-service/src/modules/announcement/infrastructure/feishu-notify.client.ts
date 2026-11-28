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
/** 应用未开通 im 发消息权限（码值见 PERMISSION_ERROR_CODE） */
const PERMISSION_ERROR_CODE = 99991672;
const IM_SCOPE_QUERY = "im:message:send,im:message,im:message:send_as_bot";

interface FeishuTextContent {
  text: string;
}

interface TokenCacheEntry {
  token: string;
  expiresAt: number;
}

/**
 * 行政公告飞书全员广播：仅使用 FEISHU_NOTIFY_APP（与 FEISHU_APP 同一登录应用时由环境变量指定）。
 * 站内通知为发布主路径；飞书失败只记日志，不回滚已写入的站内信。
 */
@Injectable()
export class FeishuNotifyClient implements FeishuNotifyPort {
  private readonly logger = new Logger(FeishuNotifyClient.name);
  private readonly appId: string;
  private readonly appSecret: string;
  private readonly tokenCache = new Map<string, TokenCacheEntry>();
  private permissionDenied = false;

  constructor(private readonly config: ConfigService) {
    this.appId = this.config.get<string>("FEISHU_NOTIFY_APP_ID") ?? "";
    this.appSecret = this.config.get<string>("FEISHU_NOTIFY_APP_SECRET") ?? "";
    this.logger.log(
      `FeishuNotifyClient initialized: appId=${this.appId || "empty"}, appSecret=${this.appSecret ? "***" : "empty"}`
    );
  }

  async broadcast(unionIds: string[], title: string, content: string): Promise<FeishuBroadcastResult> {
    const targets = unionIds.filter((id) => id.trim().length > 0);
    if (targets.length === 0) return { sent: 0, failed: 0 };
    if (!this.appId || !this.appSecret) {
      this.logger.warn("FEISHU_NOTIFY_APP_ID/SECRET not configured, skip feishu broadcast");
      return { sent: 0, failed: targets.length };
    }
    if (this.permissionDenied) {
      this.logger.error(
        `skip feishu broadcast: app ${this.appId} still lacks im permission, grant at ${this.grantUrl()}`
      );
      return { sent: 0, failed: targets.length };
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
          await this.sendText(unionId, text);
          sent += 1;
        } catch (error) {
          failed += 1;
          if (this.isPermissionError(error)) {
            this.permissionDenied = true;
            this.logger.error(`feishu app ${this.appId} missing im scope; open ${this.grantUrl()}`);
          }
          this.logger.error(
            `feishu broadcast failed for unionId=${unionId}: ${error instanceof Error ? error.message : String(error)}`
          );
        }
      }
    });
    await Promise.all(workers);
    this.logger.log(`feishu broadcast done: sent=${sent}, failed=${failed}, total=${targets.length}`);
    if (failed > 0 && this.permissionDenied) {
      this.logger.error(`action required: enable im permission for ${this.appId} → ${this.grantUrl()}`);
    }
    return { sent, failed };
  }

  private grantUrl(): string {
    return `https://open.feishu.cn/app/${this.appId}/auth?q=${IM_SCOPE_QUERY}&op_from=openapi&token_type=tenant`;
  }

  private isPermissionError(error: unknown): boolean {
    if (error instanceof Error && "feishuCode" in error) {
      return (error as { feishuCode?: number }).feishuCode === PERMISSION_ERROR_CODE;
    }
    if (axios.isAxiosError(error)) {
      const data = error.response?.data as { code?: number } | undefined;
      return data?.code === PERMISSION_ERROR_CODE;
    }
    return false;
  }

  private async sendText(unionId: string, text: string): Promise<void> {
    const token = await this.getTenantAccessToken();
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
          `feishu im request failed: ${axiosError.response?.status} ${JSON.stringify(axiosError.response?.data)}`
        );
        if (feishuCode === PERMISSION_ERROR_CODE) {
          const permErr = new Error(
            `feishu permission denied code=${feishuCode}; grant: ${this.grantUrl()}`
          ) as Error & { feishuCode?: number };
          permErr.feishuCode = feishuCode;
          throw permErr;
        }
      }
      throw error;
    }
  }

  private async getTenantAccessToken(): Promise<string> {
    const cached = this.tokenCache.get(this.appId);
    if (cached && Date.now() < cached.expiresAt) return cached.token;

    const res = await axios.post(
      FEISHU_TOKEN_URL,
      { app_id: this.appId, app_secret: this.appSecret },
      { headers: { "Content-Type": "application/json" }, timeout: FEISHU_API_TIMEOUT_MS }
    );
    const body = res.data as { tenant_access_token?: string; code: number; msg: string };
    if (body.code !== 0 || !body.tenant_access_token) {
      throw new Error(`Failed to get tenant_access_token: ${body.msg}`);
    }
    this.tokenCache.set(this.appId, {
      token: body.tenant_access_token,
      expiresAt: Date.now() + TOKEN_REFRESH_BUFFER_MS,
    });
    return body.tenant_access_token;
  }
}
