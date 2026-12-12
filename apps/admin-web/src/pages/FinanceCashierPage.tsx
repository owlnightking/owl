/**
 * 资金出纳 —— 页面级小 tab 五段：账户（含现金红线）/ 收付款（标记付款需审批单号）/
 * 流水对账（导入 + 自动匹配）/ 票据 / 日报与日记账。
 */
import { useCallback, useState } from "react";
import {
  Button,
  DatePicker,
  Drawer,
  Form,
  Input,
  InputNumber,
  Notification,
  Pagination,
  Popconfirm,
  Select,
  Spin,
  Table,
  Tabs,
  Tag,
  Tooltip,
} from "@arco-design/web-react";
import { IconPlus, IconRefresh, IconSearch } from "@arco-design/web-react/icon";
import type { ColumnProps } from "@arco-design/web-react/es/Table";
import {
  BANK_ACCOUNT_TYPES,
  BANK_ACCOUNT_TYPE_KEYS,
  BILL_STATUS,
  BILL_STATUS_KEYS,
  PAYMENT_DIRECTIONS,
  PAYMENT_ORDER_STATUS,
  type BankAccountType,
  type BillStatus,
  type PaymentDirection,
} from "@owl/shared";
import { get, post, put } from "../api/client";
import { Can } from "../components/Can";

interface AccountItem {
  id: number;
  name: string;
  type: BankAccountType;
  accountNo: string | null;
  bankName: string | null;
  minBalance: string;
  enabled: boolean;
  remark: string | null;
}

interface OrderItem {
  id: number;
  direction: PaymentDirection;
  bankAccountName: string;
  amount: string;
  counterparty: string | null;
  summary: string;
  approvalNo: string | null;
  status: "pending" | "paid";
  paidAt: string | null;
  occurredAt: string;
}

interface StatementItem {
  id: number;
  bankAccountName: string;
  occurredAt: string;
  direction: PaymentDirection;
  amount: string;
  counterparty: string | null;
  summary: string | null;
  matchedOrderId: number | null;
}

interface BillItem {
  id: number;
  billNo: string;
  type: string;
  amount: string;
  counterparty: string | null;
  dueAt: string | null;
  status: BillStatus;
  remark: string | null;
}

interface DailyRow {
  bankAccountId: number;
  name: string;
  opening: string;
  income: string;
  expense: string;
  balance: string;
  minBalance: string;
  redLineHit: boolean;
}

interface JournalData {
  bankAccountName: string;
  opening: string;
  closing: string;
  lines: {
    id: number;
    occurredAt: string;
    direction: PaymentDirection;
    amount: string;
    counterparty: string | null;
    summary: string | null;
    balance: string;
  }[];
}

type TabKey = "accounts" | "orders" | "statements" | "bills" | "report";

const DATE_FORMAT = "YYYY-MM-DD";
const PAGE_SIZE_OPTIONS = [10, 20, 50, 100];
const DEFAULT_PAGE_SIZE = 10;

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

function notifyError(error: unknown, fallback: string) {
  Notification.error({ title: "失败", content: error instanceof Error ? error.message : fallback });
}

export function FinanceCashierPage() {
  const [tab, setTab] = useState<TabKey>("accounts");
  const [accounts, setAccounts] = useState<AccountItem[]>([]);
  const [accountLoading, setAccountLoading] = useState(false);
  const [accountDrawer, setAccountDrawer] = useState(false);
  const [accountForm] = Form.useForm<{
    name?: string;
    type?: BankAccountType;
    accountNo?: string;
    bankName?: string;
    minBalance?: number;
    remark?: string;
  }>();

  const [orders, setOrders] = useState<OrderItem[]>([]);
  const [orderTotal, setOrderTotal] = useState(0);
  const [orderPage, setOrderPage] = useState(1);
  const [orderPageSize, setOrderPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [orderLoading, setOrderLoading] = useState(false);
  const [orderDrawer, setOrderDrawer] = useState(false);
  const [orderForm] = Form.useForm<{
    direction?: PaymentDirection;
    bankAccountId?: number;
    amount?: number;
    counterparty?: string;
    summary?: string;
    approvalNo?: string;
    occurredAt?: string;
    remark?: string;
  }>();

  const [statements, setStatements] = useState<StatementItem[]>([]);
  const [statementTotal, setStatementTotal] = useState(0);
  const [statementPage, setStatementPage] = useState(1);
  const [statementPageSize, setStatementPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [statementLoading, setStatementLoading] = useState(false);
  const [importDrawer, setImportDrawer] = useState(false);
  const [importForm] = Form.useForm<{
    bankAccountId?: number;
    occurredAt?: string;
    direction?: PaymentDirection;
    amount?: number;
    counterparty?: string;
    summary?: string;
  }>();

  const [bills, setBills] = useState<BillItem[]>([]);
  const [billLoading, setBillLoading] = useState(false);
  const [billDrawer, setBillDrawer] = useState(false);
  const [billForm] = Form.useForm<{
    billNo?: string;
    type?: string;
    amount?: number;
    counterparty?: string;
    dueAt?: string;
    remark?: string;
  }>();

  const [dailyDate, setDailyDate] = useState(today());
  const [dailyRows, setDailyRows] = useState<DailyRow[]>([]);
  const [journal, setJournal] = useState<JournalData | null>(null);
  const [journalAccountId, setJournalAccountId] = useState<number | undefined>(undefined);
  const [reportLoading, setReportLoading] = useState(false);

  const loadAccounts = useCallback(async () => {
    setAccountLoading(true);
    try {
      setAccounts(await get<AccountItem[]>("/finance/bank-accounts"));
    } catch (error) {
      notifyError(error, "加载失败");
    } finally {
      setAccountLoading(false);
    }
  }, []);

  const loadOrders = useCallback(async (page: number, pageSize: number) => {
    setOrderLoading(true);
    try {
      const response = await get<{ list: OrderItem[]; total: number }>("/finance/payment-orders", { page, pageSize });
      setOrders(response.list);
      setOrderTotal(response.total);
    } catch (error) {
      notifyError(error, "加载失败");
    } finally {
      setOrderLoading(false);
    }
  }, []);

  const loadStatements = useCallback(async (page: number, pageSize: number) => {
    setStatementLoading(true);
    try {
      const response = await get<{ list: StatementItem[]; total: number }>("/finance/bank-statements", {
        page,
        pageSize,
      });
      setStatements(response.list);
      setStatementTotal(response.total);
    } catch (error) {
      notifyError(error, "加载失败");
    } finally {
      setStatementLoading(false);
    }
  }, []);

  const loadBills = useCallback(async () => {
    setBillLoading(true);
    try {
      setBills(await get<BillItem[]>("/finance/bills"));
    } catch (error) {
      notifyError(error, "加载失败");
    } finally {
      setBillLoading(false);
    }
  }, []);

  const loadDaily = useCallback(async () => {
    setReportLoading(true);
    try {
      setDailyRows(await get<DailyRow[]>("/finance/cashier/daily-report", { date: dailyDate }));
    } catch (error) {
      notifyError(error, "加载失败");
    } finally {
      setReportLoading(false);
    }
  }, [dailyDate]);

  const loadJournal = useCallback(async () => {
    if (!journalAccountId) return;
    setReportLoading(true);
    try {
      const [year, month] = dailyDate.split("-").map(Number);
      const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
      setJournal(
        await get<JournalData>("/finance/cashier/journal", {
          bankAccountId: journalAccountId,
          from: `${dailyDate.slice(0, 7)}-01`,
          to: `${dailyDate.slice(0, 7)}-${String(last).padStart(2, "0")}`,
        })
      );
    } catch (error) {
      notifyError(error, "加载失败");
    } finally {
      setReportLoading(false);
    }
  }, [journalAccountId, dailyDate]);

  const openTab = (key: TabKey) => {
    setTab(key);
    if (key === "accounts") void loadAccounts();
    if (key === "orders") void loadOrders(orderPage, orderPageSize);
    if (key === "statements") void loadStatements(statementPage, statementPageSize);
    if (key === "bills") void loadBills();
  };

  const saveAccount = async () => {
    const values = await accountForm.validate().catch(() => null);
    if (!values) return;
    try {
      await post("/finance/bank-accounts", {
        ...values,
        minBalance: String(values.minBalance ?? 0),
        enabled: true,
      });
      Notification.success({ title: "成功", content: "账户已新增" });
      setAccountDrawer(false);
      void loadAccounts();
    } catch (error) {
      notifyError(error, "加载失败");
    }
  };

  const saveOrder = async () => {
    const values = await orderForm.validate().catch(() => null);
    if (!values) return;
    try {
      await post("/finance/payment-orders", { ...values, amount: String(values.amount ?? 0) });
      Notification.success({ title: "成功", content: "收付款单已创建" });
      setOrderDrawer(false);
      void loadOrders(orderPage, orderPageSize);
    } catch (error) {
      notifyError(error, "加载失败");
    }
  };

  const markPaid = async (record: OrderItem) => {
    try {
      await post(`/finance/payment-orders/${record.id}/paid`, { paidAt: today() });
      Notification.success({ title: "成功", content: "已标记付款" });
      void loadOrders(orderPage, orderPageSize);
    } catch (error) {
      notifyError(error, "加载失败");
    }
  };

  const importStatement = async () => {
    const values = await importForm.validate().catch(() => null);
    if (!values) return;
    try {
      const result = await post<{ imported: number; matched: number }>("/finance/bank-statements/import", {
        rows: [
          {
            bankAccountId: values.bankAccountId ?? 0,
            occurredAt: values.occurredAt ?? "",
            direction: values.direction ?? "in",
            amount: String(values.amount ?? 0),
            counterparty: values.counterparty ?? null,
            summary: values.summary ?? null,
          },
        ],
      });
      Notification.success({ title: "成功", content: `导入 ${result.imported} 条，自动匹配 ${result.matched} 条` });
      setImportDrawer(false);
      void loadStatements(statementPage, statementPageSize);
    } catch (error) {
      notifyError(error, "加载失败");
    }
  };

  const autoMatch = async () => {
    try {
      const result = await post<{ matched: number }>("/finance/bank-statements/auto-match", {});
      Notification.success({ title: "成功", content: `自动匹配 ${result.matched} 条` });
      void loadStatements(statementPage, statementPageSize);
    } catch (error) {
      notifyError(error, "加载失败");
    }
  };

  const saveBill = async () => {
    const values = await billForm.validate().catch(() => null);
    if (!values) return;
    try {
      await post("/finance/bills", { ...values, amount: String(values.amount ?? 0), dueAt: values.dueAt ?? null });
      Notification.success({ title: "成功", content: "票据已登记" });
      setBillDrawer(false);
      void loadBills();
    } catch (error) {
      notifyError(error, "加载失败");
    }
  };

  const updateBillStatus = async (record: BillItem, status: BillStatus) => {
    try {
      await put(`/finance/bills/${record.id}/status`, { status });
      Notification.success({ title: "成功", content: "票据状态已更新" });
      void loadBills();
    } catch (error) {
      notifyError(error, "加载失败");
    }
  };

  const accountColumns: ColumnProps<AccountItem>[] = [
    { title: "账户名称", dataIndex: "name", width: 180 },
    { title: "类型", dataIndex: "type", width: 90, render: (value: BankAccountType) => BANK_ACCOUNT_TYPES[value] },
    { title: "账号", dataIndex: "accountNo", width: 180, render: (value: string | null) => value ?? "-" },
    { title: "开户行", dataIndex: "bankName", width: 160, render: (value: string | null) => value ?? "-" },
    { title: "现金红线", dataIndex: "minBalance", width: 110 },
    {
      title: "状态",
      dataIndex: "enabled",
      width: 90,
      render: (value: boolean) => (value ? <Tag color="green">启用</Tag> : <Tag color="gray">停用</Tag>),
    },
  ];

  const orderColumns: ColumnProps<OrderItem>[] = [
    {
      title: "方向",
      dataIndex: "direction",
      width: 80,
      render: (value: PaymentDirection) => (
        <Tag color={value === "in" ? "green" : "red"}>{PAYMENT_DIRECTIONS[value]}</Tag>
      ),
    },
    { title: "账户", dataIndex: "bankAccountName", width: 140 },
    { title: "金额", dataIndex: "amount", width: 110 },
    { title: "摘要", dataIndex: "summary", width: 180 },
    { title: "对方", dataIndex: "counterparty", width: 130, render: (value: string | null) => value ?? "-" },
    { title: "审批单号", dataIndex: "approvalNo", width: 140, render: (value: string | null) => value ?? "-" },
    {
      title: "状态",
      dataIndex: "status",
      width: 90,
      render: (value: "pending" | "paid") => (
        <Tag color={value === "paid" ? "green" : "orange"}>{PAYMENT_ORDER_STATUS[value]}</Tag>
      ),
    },
    {
      title: "操作",
      dataIndex: "actions",
      fixed: "right" as const,
      width: 110,
      render: (_: unknown, record: OrderItem) =>
        record.status === "pending" ? (
          <Can permission="finance:cashier:write" fallback={<span className="text-gray-400">-</span>}>
            <Popconfirm className="w-64" title="确认标记已付款？需已填飞书审批单号。" onOk={() => markPaid(record)}>
              <Button type="text" size="small">
                标记付款
              </Button>
            </Popconfirm>
          </Can>
        ) : (
          <span className="text-gray-400">已付款</span>
        ),
    },
  ];

  const statementColumns: ColumnProps<StatementItem>[] = [
    { title: "日期", dataIndex: "occurredAt", width: 120, render: (value: string) => value.slice(0, 10) },
    { title: "账户", dataIndex: "bankAccountName", width: 140 },
    {
      title: "方向",
      dataIndex: "direction",
      width: 80,
      render: (value: PaymentDirection) => PAYMENT_DIRECTIONS[value],
    },
    { title: "金额", dataIndex: "amount", width: 110 },
    { title: "对方", dataIndex: "counterparty", width: 150, render: (value: string | null) => value ?? "-" },
    { title: "摘要", dataIndex: "summary", width: 170, render: (value: string | null) => value ?? "-" },
    {
      title: "对账",
      dataIndex: "matchedOrderId",
      width: 110,
      render: (value: number | null) => (value ? <Tag color="green">已匹配</Tag> : <Tag color="orange">未匹配</Tag>),
    },
  ];

  const billColumns: ColumnProps<BillItem>[] = [
    { title: "票据号", dataIndex: "billNo", width: 150 },
    { title: "类型", dataIndex: "type", width: 150 },
    { title: "金额", dataIndex: "amount", width: 120 },
    { title: "对方", dataIndex: "counterparty", width: 150, render: (value: string | null) => value ?? "-" },
    {
      title: "到期日",
      dataIndex: "dueAt",
      width: 120,
      render: (value: string | null) => (value ? value.slice(0, 10) : "-"),
    },
    {
      title: "状态",
      dataIndex: "status",
      width: 100,
      render: (value: BillStatus) => <Tag>{BILL_STATUS[value]}</Tag>,
    },
    {
      title: "操作",
      dataIndex: "actions",
      fixed: "right" as const,
      width: 150,
      render: (_: unknown, record: BillItem) => (
        <Can permission="finance:cashier:write" fallback={<span className="text-gray-400">-</span>}>
          <Select
            size="mini"
            style={{ width: 110 }}
            placeholder="改状态"
            value={undefined}
            onChange={(value) => void updateBillStatus(record, value as BillStatus)}
            options={BILL_STATUS_KEYS.map((key) => ({ label: BILL_STATUS[key], value: key }))}
          />
        </Can>
      ),
    },
  ];

  const dailyColumns: ColumnProps<DailyRow>[] = [
    { title: "账户", dataIndex: "name", width: 160 },
    { title: "期初余额", dataIndex: "opening", width: 120 },
    { title: "当日收入", dataIndex: "income", width: 110 },
    { title: "当日支出", dataIndex: "expense", width: 110 },
    { title: "当前余额", dataIndex: "balance", width: 120 },
    {
      title: "红线",
      dataIndex: "redLineHit",
      width: 110,
      render: (value: boolean, record: DailyRow) =>
        value ? <Tag color="red">触线（红线 {record.minBalance}）</Tag> : <Tag color="green">正常</Tag>,
    },
  ];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-gray-800">资金出纳</h1>
      </div>
      <Tabs
        type="capsule"
        size="small"
        className="w-fit shrink-0"
        activeTab={tab}
        onChange={(key) => openTab(key as TabKey)}
      >
        <Tabs.TabPane key="accounts" title="账户" />
        <Tabs.TabPane key="orders" title="收付款" />
        <Tabs.TabPane key="statements" title="流水对账" />
        <Tabs.TabPane key="bills" title="票据" />
        <Tabs.TabPane key="report" title="日报与日记账" />
      </Tabs>

      {tab === "accounts" ? (
        <div className="flex flex-col gap-4">
          <div className="flex items-center gap-2">
            <div className="ml-auto">
              <Can permission="finance:cashier:write">
                <Tooltip content="新增账户">
                  <Button
                    icon={<IconPlus />}
                    onClick={() => {
                      accountForm.resetFields();
                      accountForm.setFieldsValue({ type: "bank", minBalance: 0 });
                      setAccountDrawer(true);
                    }}
                  />
                </Tooltip>
              </Can>
            </div>
          </div>
          <Table
            rowKey="id"
            columns={accountColumns}
            data={accounts}
            pagination={false}
            loading={accountLoading}
            scroll={{ x: 880 }}
          />
        </div>
      ) : null}

      {tab === "orders" ? (
        <div className="flex flex-col gap-4">
          <div className="flex items-center gap-2">
            <div className="ml-auto">
              <Can permission="finance:cashier:write">
                <Tooltip content="新建收付款单">
                  <Button
                    icon={<IconPlus />}
                    onClick={() => {
                      orderForm.resetFields();
                      orderForm.setFieldsValue({ direction: "out", occurredAt: today() });
                      setOrderDrawer(true);
                    }}
                  />
                </Tooltip>
              </Can>
            </div>
          </div>
          <Spin loading={orderLoading} dot block>
            <Table rowKey="id" columns={orderColumns} data={orders} pagination={false} scroll={{ x: 1100 }} />
          </Spin>
          <div className="mt-2 flex justify-end">
            <Pagination
              showTotal={(count) => `共 ${count} 条`}
              total={orderTotal}
              current={orderPage}
              pageSize={orderPageSize}
              sizeCanChange
              sizeOptions={PAGE_SIZE_OPTIONS}
              onChange={(p, s) => {
                setOrderPage(p);
                setOrderPageSize(s);
                void loadOrders(p, s);
              }}
              onPageSizeChange={(s) => {
                setOrderPageSize(s);
                setOrderPage(1);
                void loadOrders(1, s);
              }}
            />
          </div>
        </div>
      ) : null}

      {tab === "statements" ? (
        <div className="flex flex-col gap-4">
          <div className="flex items-center gap-2">
            <div className="ml-auto flex items-center gap-2">
              <Popconfirm className="w-56" title="确认触发自动匹配对账？" onOk={autoMatch}>
                <Button size="small">自动匹配</Button>
              </Popconfirm>
              <Can permission="finance:cashier:write">
                <Tooltip content="导入流水">
                  <Button
                    icon={<IconPlus />}
                    onClick={() => {
                      importForm.resetFields();
                      importForm.setFieldsValue({
                        occurredAt: today(),
                        direction: "in",
                        bankAccountId: accounts[0]?.id,
                      });
                      void loadAccounts();
                      setImportDrawer(true);
                    }}
                  />
                </Tooltip>
              </Can>
            </div>
          </div>
          <Spin loading={statementLoading} dot block>
            <Table rowKey="id" columns={statementColumns} data={statements} pagination={false} scroll={{ x: 900 }} />
          </Spin>
          <div className="mt-2 flex justify-end">
            <Pagination
              showTotal={(count) => `共 ${count} 条`}
              total={statementTotal}
              current={statementPage}
              pageSize={statementPageSize}
              sizeCanChange
              sizeOptions={PAGE_SIZE_OPTIONS}
              onChange={(p, s) => {
                setStatementPage(p);
                setStatementPageSize(s);
                void loadStatements(p, s);
              }}
              onPageSizeChange={(s) => {
                setStatementPageSize(s);
                setStatementPage(1);
                void loadStatements(1, s);
              }}
            />
          </div>
        </div>
      ) : null}

      {tab === "bills" ? (
        <div className="flex flex-col gap-4">
          <div className="flex items-center gap-2">
            <div className="ml-auto">
              <Can permission="finance:cashier:write">
                <Tooltip content="登记票据">
                  <Button
                    icon={<IconPlus />}
                    onClick={() => {
                      billForm.resetFields();
                      setBillDrawer(true);
                    }}
                  />
                </Tooltip>
              </Can>
            </div>
          </div>
          <Table
            rowKey="id"
            columns={billColumns}
            data={bills}
            pagination={false}
            loading={billLoading}
            scroll={{ x: 950 }}
          />
        </div>
      ) : null}

      {tab === "report" ? (
        <div className="flex flex-col gap-4">
          <div className="flex items-center gap-2">
            <DatePicker
              format={DATE_FORMAT}
              style={{ width: 160 }}
              value={dailyDate}
              onChange={(value) => value && setDailyDate(value)}
            />
            <Button type="primary" icon={<IconSearch />} onClick={() => void loadDaily()}>
              资金日报
            </Button>
            <Select
              style={{ width: 180 }}
              placeholder="日记账账户"
              allowClear
              value={journalAccountId}
              onChange={(value) => setJournalAccountId(value as number | undefined)}
              options={accounts.map((item) => ({ label: item.name, value: item.id }))}
            />
            <Button icon={<IconSearch />} onClick={() => void loadJournal()}>
              日记账
            </Button>
            <Button icon={<IconRefresh />} onClick={() => void loadAccounts()} />
          </div>
          <Spin loading={reportLoading} dot block>
            <Table
              rowKey="bankAccountId"
              columns={dailyColumns}
              data={dailyRows}
              pagination={false}
              scroll={{ x: 820 }}
            />
            {journal ? (
              <div className="mt-6">
                <div className="mb-2 text-sm font-medium text-gray-600">
                  日记账 · {journal.bankAccountName}（期初 {journal.opening}，期末 {journal.closing}）
                </div>
                <Table
                  rowKey="id"
                  size="small"
                  pagination={false}
                  scroll={{ x: 720 }}
                  columns={[
                    {
                      title: "日期",
                      dataIndex: "occurredAt",
                      width: 110,
                      render: (value: string) => value.slice(0, 10),
                    },
                    {
                      title: "方向",
                      dataIndex: "direction",
                      width: 70,
                      render: (value: PaymentDirection) => PAYMENT_DIRECTIONS[value],
                    },
                    { title: "金额", dataIndex: "amount", width: 100 },
                    {
                      title: "对方",
                      dataIndex: "counterparty",
                      width: 130,
                      render: (value: string | null) => value ?? "-",
                    },
                    { title: "摘要", dataIndex: "summary", width: 150, render: (value: string | null) => value ?? "-" },
                    { title: "余额", dataIndex: "balance", width: 110 },
                  ]}
                  data={journal.lines}
                />
              </div>
            ) : null}
          </Spin>
        </div>
      ) : null}

      <Drawer
        visible={accountDrawer}
        placement="right"
        width={480}
        title="新增资金账户"
        unmountOnExit
        okText="保存"
        onOk={saveAccount}
        onCancel={() => setAccountDrawer(false)}
      >
        <Form form={accountForm} layout="vertical">
          <Form.Item label="账户名称" field="name" rules={[{ required: true, message: "请输入名称" }]}>
            <Input placeholder="如 工行基本户" allowClear />
          </Form.Item>
          <Form.Item label="类型" field="type" rules={[{ required: true, message: "请选择类型" }]}>
            <Select style={{ width: "100%" }}>
              {BANK_ACCOUNT_TYPE_KEYS.map((key) => (
                <Select.Option key={key} value={key}>
                  {BANK_ACCOUNT_TYPES[key]}
                </Select.Option>
              ))}
            </Select>
          </Form.Item>
          <Form.Item label="账号" field="accountNo">
            <Input placeholder="可选" allowClear />
          </Form.Item>
          <Form.Item label="开户行" field="bankName">
            <Input placeholder="可选" allowClear />
          </Form.Item>
          <Form.Item label="现金红线（余额下限）" field="minBalance">
            <InputNumber min={0} style={{ width: "100%" }} />
          </Form.Item>
          <Form.Item label="备注" field="remark">
            <Input placeholder="可选" allowClear />
          </Form.Item>
        </Form>
      </Drawer>

      <Drawer
        visible={orderDrawer}
        placement="right"
        width={480}
        title="新建收付款单"
        unmountOnExit
        okText="保存"
        onOk={saveOrder}
        onCancel={() => setOrderDrawer(false)}
      >
        <Form form={orderForm} layout="vertical">
          <Form.Item label="方向" field="direction" rules={[{ required: true, message: "请选择方向" }]}>
            <Select style={{ width: "100%" }}>
              {Object.entries(PAYMENT_DIRECTIONS).map(([key, label]) => (
                <Select.Option key={key} value={key}>
                  {label}
                </Select.Option>
              ))}
            </Select>
          </Form.Item>
          <Form.Item label="资金账户" field="bankAccountId" rules={[{ required: true, message: "请选择账户" }]}>
            <Select style={{ width: "100%" }}>
              {accounts.map((item) => (
                <Select.Option key={item.id} value={item.id}>
                  {item.name}
                </Select.Option>
              ))}
            </Select>
          </Form.Item>
          <Form.Item label="金额" field="amount" rules={[{ required: true, message: "请输入金额" }]}>
            <InputNumber min={0} precision={2} style={{ width: "100%" }} />
          </Form.Item>
          <Form.Item label="摘要" field="summary" rules={[{ required: true, message: "请输入摘要" }]}>
            <Input placeholder="如 支付供应商货款" allowClear />
          </Form.Item>
          <Form.Item label="对方单位/人" field="counterparty">
            <Input placeholder="可选" allowClear />
          </Form.Item>
          <Form.Item label="飞书审批单号" field="approvalNo">
            <Input placeholder="标记付款必填" allowClear />
          </Form.Item>
          <Form.Item label="发生日期" field="occurredAt" rules={[{ required: true, message: "请选择日期" }]}>
            <DatePicker style={{ width: "100%" }} format={DATE_FORMAT} />
          </Form.Item>
          <Form.Item label="备注" field="remark">
            <Input placeholder="可选" allowClear />
          </Form.Item>
        </Form>
      </Drawer>

      <Drawer
        visible={importDrawer}
        placement="right"
        width={480}
        title="导入流水（单条）"
        unmountOnExit
        okText="导入"
        onOk={importStatement}
        onCancel={() => setImportDrawer(false)}
      >
        <Form form={importForm} layout="vertical">
          <Form.Item label="资金账户" field="bankAccountId" rules={[{ required: true, message: "请选择账户" }]}>
            <Select style={{ width: "100%" }}>
              {accounts.map((item) => (
                <Select.Option key={item.id} value={item.id}>
                  {item.name}
                </Select.Option>
              ))}
            </Select>
          </Form.Item>
          <Form.Item label="发生日期" field="occurredAt" rules={[{ required: true, message: "请选择日期" }]}>
            <DatePicker style={{ width: "100%" }} format={DATE_FORMAT} />
          </Form.Item>
          <Form.Item label="方向" field="direction" rules={[{ required: true, message: "请选择方向" }]}>
            <Select style={{ width: "100%" }}>
              {Object.entries(PAYMENT_DIRECTIONS).map(([key, label]) => (
                <Select.Option key={key} value={key}>
                  {label}
                </Select.Option>
              ))}
            </Select>
          </Form.Item>
          <Form.Item label="金额" field="amount" rules={[{ required: true, message: "请输入金额" }]}>
            <InputNumber min={0} precision={2} style={{ width: "100%" }} />
          </Form.Item>
          <Form.Item label="对方单位/人" field="counterparty">
            <Input placeholder="可选" allowClear />
          </Form.Item>
          <Form.Item label="摘要" field="summary">
            <Input placeholder="可选" allowClear />
          </Form.Item>
          <div className="text-xs text-gray-400">导入后自动执行一次匹配（同账户/同方向/同金额，日期窗口 7 天）。</div>
        </Form>
      </Drawer>

      <Drawer
        visible={billDrawer}
        placement="right"
        width={480}
        title="登记票据"
        unmountOnExit
        okText="保存"
        onOk={saveBill}
        onCancel={() => setBillDrawer(false)}
      >
        <Form form={billForm} layout="vertical">
          <Form.Item label="票据号" field="billNo" rules={[{ required: true, message: "请输入票据号" }]}>
            <Input placeholder="如 PJ2026001" allowClear />
          </Form.Item>
          <Form.Item label="类型" field="type" rules={[{ required: true, message: "请输入类型" }]}>
            <Input placeholder="如 银行承兑汇票" allowClear />
          </Form.Item>
          <Form.Item label="金额" field="amount" rules={[{ required: true, message: "请输入金额" }]}>
            <InputNumber min={0} precision={2} style={{ width: "100%" }} />
          </Form.Item>
          <Form.Item label="对方单位" field="counterparty">
            <Input placeholder="可选" allowClear />
          </Form.Item>
          <Form.Item label="到期日" field="dueAt">
            <DatePicker style={{ width: "100%" }} format={DATE_FORMAT} allowClear />
          </Form.Item>
          <Form.Item label="备注" field="remark">
            <Input placeholder="可选" allowClear />
          </Form.Item>
        </Form>
      </Drawer>
    </div>
  );
}
