export interface PayrollDeptRow {
  departmentName: string;
  gross: string;
  socialInsurance: string;
  tax: string;
}

export interface PayrollPushInput {
  period: string;
  rows: PayrollDeptRow[];
  operatorId: number | null;
}

export interface PayrollPushItem {
  id: number;
  period: string;
  rows: PayrollDeptRow[];
  voucherIds: number[];
  createdAt: string;
}

export interface PayrollRepositoryPort {
  findPush(period: string): Promise<PayrollPushItem | null>;
  createPush(input: PayrollPushInput & { voucherIds: number[] }): Promise<PayrollPushItem>;
  findPeriodClose(period: string): Promise<{ status: string; closedAt: string | null } | null>;
  closePeriod(period: string, operatorId: number): Promise<boolean>;
}

export const PAYROLL_REPOSITORY = Symbol("PAYROLL_REPOSITORY");
export const PAYROLL_SERVICE = Symbol("PAYROLL_SERVICE");
export const PERIOD_CLOSE_SERVICE = Symbol("PERIOD_CLOSE_SERVICE");
