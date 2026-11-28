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

interface FeishuTextContent {
  text: string;
}

/**
 * 行政公告飞书全员广播：使用独立通知应用（FEISHU_NOTIFY_APP_ID）逐人私聊。
 * 站内通知为发布主路径；飞书失败只记日志，不回滚已写入的站内信。
 */
@Injectable()
export class FeishuNotifyClient implements FeishuNotifyPort {
  private readonly logger = new Logger(FeishuNotifyClient.name);
  private readonly appId: string;
  private readonly appSecret: string;
  private tenantAccessToken: string | null = null;
  private tokenExpiresAt = 0;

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
        throw new Error(`feishu im error: code=${payload.code}, msg=${payload.msg}`);
      }
    } catch (error) {
      if (axios.isAxiosError(error)) {
        const axiosError = error as AxiosError;
        this.logger.error(
          `feishu im request failed: ${axiosError.response?.status} ${JSON.stringify(axiosError.response?.data)}`
        );
      }
      throw error;
    }
  }

  private async getTenantAccessToken(): Promise<string> {
    if (this.tenantAccessToken && Date.now() < this.tokenExpiresAt) {
      return this.tenantAccessToken;
    }
    const res = await axios.post(
      FEISHU_TOKEN_URL,
      { app_id: this.appId, app_secret: this.appSecret },
      { headers: { "Content-Type": "application/json" }, timeout: FEISHU_API_TIMEOUT_MS }
    );
    const body = res.data as { tenant_access_token?: string; code: number; msg: string };
    if (body.code !== 0 || !body.tenant_access_token) {
      throw new Error(`Failed to get tenant_access_token: ${body.msg}`);
    }
    this.tenantAccessToken = body.tenant_access_token;
    this.tokenExpiresAt = Date.now() + TOKEN_REFRESH_BUFFER_MS;
    return this.tenantAccessToken;
  }
}
