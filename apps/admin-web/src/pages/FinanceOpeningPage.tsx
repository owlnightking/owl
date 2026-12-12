/** 期初建账 —— 按期间录入科目期初余额（借贷分列），供账簿与报表计算使用。 */
import { useCallback, useState } from "react";
import { Button, Drawer, Form, Input, Notification, Popconfirm, Table, Tooltip } from "@arco-design/web-react";
import { IconEdit, IconPlus } from "@arco-design/web-react/icon";
import type { ColumnProps } from "@arco-design/web-react/es/Table";
import { get, post } from "../api/client";
import { Can } from "../components/Can";
import { AccountPicker } from "../components/finance/AccountPicker";

interface OpeningRow {
  id: number;
  accountId: number;
  accountCode: string;
  accountName: string;
  debitAmount: string;
  creditAmount: string;
  remark: string | null;
}

function currentMonth(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

export function FinanceOpeningPage() {
  const [period, setPeriod] = useState(currentMonth());
  const [rows, setRows] = useState<OpeningRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [drawerVisible, setDrawerVisible] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form] = Form.useForm<{ accountId?: number; debitAmount?: string; creditAmount?: string; remark?: string }>();

  const load = useCallback(async (target: string) => {
    setLoading(true);
    try {
      setRows(await get<OpeningRow[]>("/finance/opening-balances", { period: target }));
    } catch (error) {
      Notification.error({ title: "失败", content: error instanceof Error ? error.message : "加载失败" });
    } finally {
      setLoading(false);
    }
  }, []);

  const handleSave = async () => {
    const values = await form.validate().catch(() => null);
    if (!values) return;
    setSaving(true);
    try {
      await post("/finance/opening-balances", {
        period,
        accountId: values.accountId ?? 0,
        debitAmount: values.debitAmount || "0.00",
        creditAmount: values.creditAmount || "0.00",
        remark: values.remark || null,
      });
      Notification.success({ title: "成功", content: "期初余额已保存" });
      setDrawerVisible(false);
      void load(period);
    } catch (error) {
      Notification.error({ title: "失败", content: error instanceof Error ? error.message : "保存失败" });
    } finally {
      setSaving(false);
    }
  };

  const columns: ColumnProps<OpeningRow>[] = [
    { title: "编码", dataIndex: "accountCode", width: 110 },
    { title: "科目", dataIndex: "accountName", width: 200 },
    { title: "期初借方", dataIndex: "debitAmount", width: 130 },
    { title: "期初贷方", dataIndex: "creditAmount", width: 130 },
    { title: "备注", dataIndex: "remark", width: 200, render: (value: string | null) => value ?? "-" },
    {
      title: "操作",
      dataIndex: "actions",
      fixed: "right" as const,
      width: 90,
      render: (_: unknown, record: OpeningRow) => (
        <Can permission="finance:opening:write">
          <Tooltip content="编辑">
            <Button
              type="text"
              icon={<IconEdit />}
              onClick={() => {
                form.setFieldsValue({
                  accountId: record.accountId,
                  debitAmount: record.debitAmount,
                  creditAmount: record.creditAmount,
                  remark: record.remark ?? "",
                });
                setDrawerVisible(true);
              }}
            />
          </Tooltip>
        </Can>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-gray-800">期初建账</h1>
        <Tooltip content="查询">
          <Button
            type="primary"
            onClick={() => {
              void load(period);
            }}
          >
            查询 {period}
          </Button>
        </Tooltip>
      </div>

      <div className="grid grid-cols-4 gap-3">
        <Input value={period} onChange={setPeriod} placeholder="期间 YYYY-MM" style={{ width: "100%" }} />
        <div className="col-start-4 flex items-center justify-end gap-2">
          <Can permission="finance:opening:write">
            <Popconfirm
              className="w-64"
              title="录入前请确认期间正确，期初将按科目 upsert。"
              onOk={() => {
                form.resetFields();
                form.setFieldsValue({ debitAmount: "0.00", creditAmount: "0.00" });
                setDrawerVisible(true);
              }}
            >
              <Tooltip content="录入期初">
                <Button icon={<IconPlus />} />
              </Tooltip>
            </Popconfirm>
          </Can>
        </div>
      </div>

      <Table rowKey="id" columns={columns} data={rows} pagination={false} loading={loading} scroll={{ x: 860 }} />

      <Drawer
        visible={drawerVisible}
        placement="right"
        width={480}
        title={`录入期初（${period}）`}
        unmountOnExit
        okText="保存"
        confirmLoading={saving}
        onOk={handleSave}
        onCancel={() => setDrawerVisible(false)}
      >
        <Form form={form} layout="vertical">
          <Form.Item label="科目" field="accountId" rules={[{ required: true, message: "请选择科目" }]}>
            <AccountPicker />
          </Form.Item>
          <div className="grid grid-cols-2 gap-3">
            <Form.Item label="期初借方" field="debitAmount">
              <Input placeholder="0.00" allowClear />
            </Form.Item>
            <Form.Item label="期初贷方" field="creditAmount">
              <Input placeholder="0.00" allowClear />
            </Form.Item>
          </div>
          <Form.Item label="备注" field="remark">
            <Input placeholder="可选" allowClear />
          </Form.Item>
        </Form>
      </Drawer>
    </div>
  );
}
