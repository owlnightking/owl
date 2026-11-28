export interface FeishuBroadcastResult {
  sent: number;
  failed: number;
}

export interface FeishuNotifyPort {
  /** 给一组飞书 union_id 逐人发送公告私聊（跨应用稳定标识） */
  broadcast(unionIds: string[], title: string, content: string): Promise<FeishuBroadcastResult>;
}

export const FEISHU_NOTIFY = Symbol("FEISHU_NOTIFY");
