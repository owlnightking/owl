/**
 * 科目种子数据类型；实际清单在同目录 seed-account-chart.json（数据文件，不参与代码扫描）。
 */
export interface SeedAccount {
  code: string;
  name: string;
  direction: "debit" | "credit";
  category: "asset" | "liability" | "equity" | "cost" | "profit";
  auxTypes?: string[];
  remark?: string;
}
