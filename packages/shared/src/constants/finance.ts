/**
 * 财务中心字典 —— 前后端共用。
 * 小企业会计准则裁剪版：科目方向 / 分类、凭证状态与来源、辅助核算类型。
 */
export const ACCOUNT_DIRECTIONS = {
  debit: "借",
  credit: "贷",
} as const;

export type AccountDirection = keyof typeof ACCOUNT_DIRECTIONS;
export const ACCOUNT_DIRECTION_KEYS = Object.keys(ACCOUNT_DIRECTIONS) as AccountDirection[];

export const ACCOUNT_CATEGORIES = {
  asset: "资产",
  liability: "负债",
  equity: "权益",
  cost: "成本",
  profit: "损益",
} as const;

export type AccountCategory = keyof typeof ACCOUNT_CATEGORIES;
export const ACCOUNT_CATEGORY_KEYS = Object.keys(ACCOUNT_CATEGORIES) as AccountCategory[];

/** 借方科目（资产/成本/费用类） */
export const DEBIT_CATEGORIES: AccountCategory[] = ["asset", "cost", "profit"];

export const AUX_TYPES = {
  department: "部门",
  supplier: "供应商",
  customer: "客户",
  employee: "员工",
} as const;

export type AuxType = keyof typeof AUX_TYPES;
export const AUX_TYPE_KEYS = Object.keys(AUX_TYPES) as AuxType[];

export const VOUCHER_STATUS = {
  draft: "草稿",
  audited: "已审核",
  posted: "已记账",
  reversed: "已红冲",
} as const;

export type VoucherStatus = keyof typeof VOUCHER_STATUS;
export const VOUCHER_STATUS_KEYS = Object.keys(VOUCHER_STATUS) as VoucherStatus[];

export const VOUCHER_SOURCE_TYPES = {
  manual: "手工",
  template: "模板",
  expense: "报销",
  payroll: "工资",
  opening: "期初",
} as const;

export type VoucherSourceType = keyof typeof VOUCHER_SOURCE_TYPES;
export const VOUCHER_SOURCE_TYPE_KEYS = Object.keys(VOUCHER_SOURCE_TYPES) as VoucherSourceType[];
