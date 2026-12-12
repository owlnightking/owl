/** 账簿 —— 页面级小 tab：科目余额表（期初/本期/期末）/ 明细账（按科目+日期区间，逐行余额）。 */
import { useCallback, useState } from "react";
import { Button, DatePicker, Input, Notification, Spin, Table, Tabs, Tooltip } from "@arco-design/web-react";
import { IconSearch } from "@arco-design/web-react/icon";
import type { ColumnProps } from "@arco-design/web-react/es/Table";
import { get } from "../api/client";
import { AccountPicker } from "../components/finance/AccountPicker";

interface BalanceRow {
  accountId: number;
  code: string;
  name: string;
  direction: string;
  category: string;
  openingDebit: string;
  openingCredit: string;
  periodDebit: string;
  periodCredit: string;
  closingDebit: string;
  closingCredit: string;
}

interface DetailLine {
  voucherNo: string;
  voucherDate: string;
  summary: string;
  aux: string | null;
  debitAmount: string;
  creditAmount: string;
  balance: string;
}

interface DetailData {
  accountCode: string;
  accountName: string;
  openingBalance: string;
  lines: DetailLine[];
  closingBalance: string;
}

const DATE_FORMAT = "YYYY-MM-DD";

function currentMonth(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

function monthRange(month: string): { from: string; to: string } {
  const [year, number] = month.split("-").map(Number);
  const last = new Date(Date.UTC(year, number, 0)).getUTCDate();
  return { from: `${month}-01`, to: `${month}-${String(last).padStart(2, "0")}` };
}

export function FinanceLedgerPage() {
  const [tab, setTab] = useState("balances");
  const [month, setMonth] = useState(currentMonth());
  const [balances, setBalances] = useState<BalanceRow[]>([]);
  const [balanceLoading, setBalanceLoading] = useState(false);
  const [accountId, setAccountId] = useState<number | undefined>(undefined);
  const [range, setRange] = useState<string[]>([]);
  const [detail, setDetail] = useState<DetailData | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [keyword, setKeyword] = useState("");

  const loadBalances = useCallback(async (target: string) => {
    setBalanceLoading(true);
    try {
      setBalances(await get<BalanceRow[]>("/finance/ledger/balances", { period: target }));
    } catch (error) {
      Notification.error({ title: "失败", content: error instanceof Error ? error.message : "加载失败" });
    } finally {
      setBalanceLoading(false);
    }
  }, []);

  const loadDetail = useCallback(async () => {
    if (!accountId) {
      Notification.warning({ title: "提示", content: "请先选择科目" });
      return;
    }
    setDetailLoading(true);
    try {
      const bounds = range[0] && range[1] ? { from: range[0], to: range[1] } : monthRange(month);
      setDetail(
        await get<DetailData>("/finance/ledger/detail", {
          accountId,
          from: bounds.from,
          to: bounds.to,
        })
      );
    } catch (error) {
      Notification.error({ title: "失败", content: error instanceof Error ? error.message : "加载失败" });
    } finally {
      setDetailLoading(false);
    }
  }, [accountId, range, month]);

  const balanceColumns: ColumnProps<BalanceRow>[] = [
    { title: "编码", dataIndex: "code", width: 100 },
    { title: "科目", dataIndex: "name", width: 160 },
    { title: "期初借", dataIndex: "openingDebit", width: 110 },
    { title: "期初贷", dataIndex: "openingCredit", width: 110 },
    { title: "本期借", dataIndex: "periodDebit", width: 110 },
    { title: "本期贷", dataIndex: "periodCredit", width: 110 },
    { title: "期末借", dataIndex: "closingDebit", width: 110 },
    { title: "期末贷", dataIndex: "closingCredit", width: 110 },
  ];

  const detailColumns: ColumnProps<DetailLine>[] = [
    { title: "日期", dataIndex: "voucherDate", width: 110 },
    { title: "凭证号", dataIndex: "voucherNo", width: 130 },
    { title: "摘要", dataIndex: "summary", width: 180 },
    { title: "辅助核算", dataIndex: "aux", width: 150, render: (value: string | null) => value ?? "-" },
    { title: "借方", dataIndex: "debitAmount", width: 100 },
    { title: "贷方", dataIndex: "creditAmount", width: 100 },
    { title: "余额", dataIndex: "balance", width: 110 },
  ];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-gray-800">账簿</h1>
      </div>
      <Tabs type="capsule" size="small" className="w-fit shrink-0" activeTab={tab} onChange={setTab}>
        <Tabs.TabPane key="balances" title="科目余额表" />
        <Tabs.TabPane key="detail" title="明细账" />
      </Tabs>

      {tab === "balances" ? (
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-4 gap-3">
            <Input
              placeholder="编码 / 名称"
              style={{ width: "100%" }}
              value={keyword}
              onChange={setKeyword}
              allowClear
            />
            <div className="col-start-4 flex items-center justify-end gap-2">
              <Tooltip content="查询">
                <Button
                  type="primary"
                  icon={<IconSearch />}
                  onClick={() => {
                    void loadBalances(month);
                  }}
                />
              </Tooltip>
            </div>
          </div>
          <Spin loading={balanceLoading} dot block>
            <Table
              rowKey="accountId"
              columns={balanceColumns}
              pagination={false}
              scroll={{ x: 900 }}
              data={
                keyword ? balances.filter((row) => row.code.includes(keyword) || row.name.includes(keyword)) : balances
              }
            />
          </Spin>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-4 gap-3">
            <AccountPicker value={accountId} onChange={setAccountId} />
            <DatePicker.MonthPicker
              format="YYYY-MM"
              style={{ width: "100%" }}
              value={month}
              onChange={(value) => {
                if (value) setMonth(value);
              }}
            />
            <DatePicker.RangePicker
              format={DATE_FORMAT}
              style={{ width: "100%" }}
              placeholder={["开始日期（可选）", "结束日期"]}
              value={range}
              onChange={(value) => setRange(value ?? [])}
            />
            <div className="col-start-4 flex items-center justify-end gap-2">
              <Tooltip content="查询">
                <Button type="primary" icon={<IconSearch />} onClick={() => void loadDetail()} />
              </Tooltip>
            </div>
          </div>
          <Spin loading={detailLoading} dot block>
            {detail ? (
              <div>
                <div className="mb-2 text-sm text-gray-600">
                  {detail.accountCode} {detail.accountName}｜期初 {detail.openingBalance}｜期末 {detail.closingBalance}
                </div>
                <Table
                  rowKey="voucherNo"
                  columns={detailColumns}
                  data={detail.lines}
                  pagination={false}
                  scroll={{ x: 880 }}
                />
              </div>
            ) : (
              <div className="text-gray-400">选择科目与期间后查询</div>
            )}
          </Spin>
        </div>
      )}
    </div>
  );
}
