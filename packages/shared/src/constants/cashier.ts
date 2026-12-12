/**
 * 财务资金出纳字典 —— 前后端共用。
 */
export const BANK_ACCOUNT_TYPES = {
  cash: "现金",
  bank: "银行",
  bill: "票据",
} as const;

export type BankAccountType = keyof typeof BANK_ACCOUNT_TYPES;
export const BANK_ACCOUNT_TYPE_KEYS = Object.keys(BANK_ACCOUNT_TYPES) as BankAccountType[];

export const PAYMENT_DIRECTIONS = {
  in: "收款",
  out: "付款",
} as const;

export type PaymentDirection = keyof typeof PAYMENT_DIRECTIONS;
export const PAYMENT_DIRECTION_KEYS = Object.keys(PAYMENT_DIRECTIONS) as PaymentDirection[];

export const PAYMENT_ORDER_STATUS = {
  pending: "待付款",
  paid: "已付款",
} as const;

export type PaymentOrderStatus = keyof typeof PAYMENT_ORDER_STATUS;

export const BILL_STATUS = {
  holding: "持有",
  endorsed: "已背书",
  cleared: "已托收",
  expired: "已过期",
} as const;

export type BillStatus = keyof typeof BILL_STATUS;
export const BILL_STATUS_KEYS = Object.keys(BILL_STATUS) as BillStatus[];
