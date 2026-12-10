/**
 * 人才中心异动类型字典 —— 前后端共用的唯一事实源。
 * 每笔异动记录「原值 → 新值 + 生效日 + 审批单号」，只增不改。
 */
export const TRANSFER_TYPES = {
  probation: "转正",
  transfer: "调岗",
  promotion: "晋升",
  salary: "调薪",
  additional_post: "兼岗",
  reporting: "汇报关系",
  resign: "离职",
} as const;

export type TransferType = keyof typeof TRANSFER_TYPES;

export const TRANSFER_TYPE_KEYS = Object.keys(TRANSFER_TYPES) as TransferType[];
