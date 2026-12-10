import type { TransferType } from "@owl/shared";

export interface TransferItem {
  id: number;
  userId: number;
  userName: string;
  userAvatar: string | null;
  employeeNo: string | null;
  departmentName: string | null;
  type: TransferType;
  fromValue: string;
  toValue: string;
  effectiveAt: string;
  approvalNo: string | null;
  remark: string | null;
  operatorId: number;
  operatorName: string | null;
  createdAt: string;
}

export interface TransferQuery {
  keyword?: string;
  type?: TransferType;
  /** 生效日起（含） */
  effectiveFrom?: string;
  /** 生效日止（含） */
  effectiveTo?: string;
  page: number;
  pageSize: number;
}

export interface TransferCreateInput {
  userId: number;
  type: TransferType;
  fromValue: string;
  toValue: string;
  effectiveAt: string;
  approvalNo?: string | null;
  remark?: string | null;
  operatorId: number;
}

export interface TransferRepositoryPort {
  list(query: TransferQuery): Promise<{ items: TransferItem[]; total: number }>;
  listByUser(userId: number): Promise<TransferItem[]>;
  create(input: TransferCreateInput): Promise<TransferItem | null>;
  /** 校验员工存在（软删除过滤），返回是否存在 */
  userExists(userId: number): Promise<boolean>;
}

export const TRANSFER_REPOSITORY = Symbol("TRANSFER_REPOSITORY");
export const TRANSFER_SERVICE = Symbol("TRANSFER_SERVICE");
