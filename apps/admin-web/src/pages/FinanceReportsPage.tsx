/** 报表 —— 三大报表（资产负债表 / 利润表 / 现金流量表）与勾稽校验展示。 */
import { useCallback, useState } from "react";
import { Button, Notification, Popconfirm, Select, Spin, Table, Tabs, Tag, Tooltip } from "@arco-design/web-react";
import { IconSearch } from "@arco-design/web-react/icon";
import type { ColumnProps } from "@arco-design/web-react/es/Table";
import { get, post } from "../api/client";

interface ReportLine {
  code: string;
  name: string;
  amount: string;
}

interface BalanceSheet {
  totalAssets: string;
  totalLiabilities: string;
  totalEquity: string;
  checkDiff: string;
  assetLines: ReportLine[];
  liabilityLines: ReportLine[];
  equityLines: ReportLine[];
}

interface IncomeStatement {
  totalRevenue: string;
  totalCostExpense: string;
  netProfit: string;
  lines: ReportLine[];
}

interface CashFlow {
  operating: string;
  investing: string;
  financing: string;
  netIncrease: string;
}

interface Reports {
  balanceSheet: BalanceSheet;
  incomeStatement: IncomeStatement;
  cashFlow: CashFlow;
  check: { balanceSheetDiff: string; profitDiff: string };
}

function currentMonth(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

const LINE_COLUMNS: ColumnProps<ReportLine>[] = [
  {
    title: "科目",
    dataIndex: "name",
    width: 220,
    render: (value: string, record: ReportLine) => `${record.code} ${value}`,
  },
  { title: "金额", dataIndex: "amount", width: 140 },
];

export function FinanceReportsPage() {
  const [tab, setTab] = useState("balance");
  const [month, setMonth] = useState(currentMonth());
  const [reports, setReports] = useState<Reports | null>(null);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async (target: string) => {
    setLoading(true);
    try {
      setReports(await get<Reports>("/finance/reports", { period: target }));
    } catch (error) {
      Notification.error({ title: "失败", content: error instanceof Error ? error.message : "加载失败" });
    } finally {
      setLoading(false);
    }
  }, []);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-gray-800">报表</h1>
        <div className="flex items-center gap-2">
          <Select
            style={{ width: 120 }}
            value={month}
            onChange={(value) => setMonth(value as string)}
            options={Array.from({ length: 6 }, (_, index) => {
              const now = new Date();
              now.setMonth(now.getMonth() - index);
              const value = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
              return { label: value, value };
            })}
          />
          <Tooltip content="查询">
            <Button
              type="primary"
              icon={<IconSearch />}
              onClick={() => {
                void load(month);
              }}
            />
          </Tooltip>
          <Popconfirm
            className="w-72"
            title={`确认结账 ${month}？勾稽差超过资产 2% 将被阻断，结账后期间凭证锁定。`}
            onOk={async () => {
              try {
                await post("/finance/period-close", { period: month });
                Notification.success({ title: "成功", content: `${month} 已结账` });
              } catch (error) {
                Notification.error({ title: "失败", content: error instanceof Error ? error.message : "结账失败" });
              }
            }}
          >
            <Button size="small">期末结账</Button>
          </Popconfirm>
        </div>
      </div>

      <Tabs type="capsule" size="small" className="w-fit shrink-0" activeTab={tab} onChange={setTab}>
        <Tabs.TabPane key="balance" title="资产负债表" />
        <Tabs.TabPane key="income" title="利润表" />
        <Tabs.TabPane key="cash" title="现金流量表" />
      </Tabs>

      <Spin loading={loading} dot block>
        {!reports ? (
          <div className="text-gray-400">选择期间后查询</div>
        ) : tab === "balance" ? (
          <div className="flex flex-col gap-4">
            <div className="flex items-center gap-4 text-sm text-gray-700">
              <span>资产合计 {reports.balanceSheet.totalAssets}</span>
              <span>负债合计 {reports.balanceSheet.totalLiabilities}</span>
              <span>权益合计 {reports.balanceSheet.totalEquity}</span>
              {reports.check.balanceSheetDiff === "0.00" ? (
                <Tag color="green">勾稽一致</Tag>
              ) : (
                <Tag color="red">勾稽差 {reports.check.balanceSheetDiff}</Tag>
              )}
            </div>
            <div>
              <div className="mb-1 text-sm font-medium text-gray-600">资产</div>
              <Table rowKey="code" columns={LINE_COLUMNS} data={reports.balanceSheet.assetLines} pagination={false} />
            </div>
            <div>
              <div className="mb-1 text-sm font-medium text-gray-600">负债</div>
              <Table
                rowKey="code"
                columns={LINE_COLUMNS}
                data={reports.balanceSheet.liabilityLines}
                pagination={false}
              />
            </div>
            <div>
              <div className="mb-1 text-sm font-medium text-gray-600">权益</div>
              <Table rowKey="code" columns={LINE_COLUMNS} data={reports.balanceSheet.equityLines} pagination={false} />
            </div>
          </div>
        ) : tab === "income" ? (
          <div className="flex flex-col gap-4">
            <div className="flex items-center gap-4 text-sm text-gray-700">
              <span>收入合计 {reports.incomeStatement.totalRevenue}</span>
              <span>成本费用合计 {reports.incomeStatement.totalCostExpense}</span>
              <span>净利润 {reports.incomeStatement.netProfit}</span>
            </div>
            <Table rowKey="code" columns={LINE_COLUMNS} data={reports.incomeStatement.lines} pagination={false} />
          </div>
        ) : (
          <div className="flex flex-col gap-2 text-sm text-gray-700">
            <div>经营活动净额：{reports.cashFlow.operating}</div>
            <div>投资活动净额：{reports.cashFlow.investing}</div>
            <div>筹资活动净额：{reports.cashFlow.financing}</div>
            <div className="font-medium">现金净增加额：{reports.cashFlow.netIncrease}</div>
            <div className="text-xs text-gray-400">
              口径：库存现金 / 银行存款 / 其他货币资金的本期净变动，按对方科目粗分为经营 / 投资 / 筹资。
            </div>
          </div>
        )}
      </Spin>
    </div>
  );
}
