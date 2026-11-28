export interface FeishuBroadcastResult {
  sent: number;
  failed: number;
}

export interface FeishuNotifyPort {
  /** 给一组飞书 open_id 逐人发送站内公告私聊 */
  broadcast(openIds: string[], title: string, content: string): Promise<FeishuBroadcastResult>;
}

export const FEISHU_NOTIFY = Symbol("FEISHU_NOTIFY");
