/** 凭证模板 —— 固定科目与摘要，制单时按模板填金额（本期由制单页手工参考模板）。 */
import { useCallback, useEffect, useState } from "react";
import { Button, Drawer, Form, Input, Notification, Popconfirm, Select, Table, Tooltip } from "@arco-design/web-react";
import { IconDelete, IconPlus } from "@arco-design/web-react/icon";
import type { ColumnProps } from "@arco-design/web-react/es/Table";
import { ACCOUNT_DIRECTIONS, ACCOUNT_DIRECTION_KEYS, type AccountDirection } from "@owl/shared";
import { get, post, del } from "../api/client";
import { Can } from "../components/Can";
import { AccountPicker } from "../components/finance/AccountPicker";

interface TemplateItem {
  accountId: number;
  accountCode: string;
  accountName: string;
  summary: string;
  direction: AccountDirection;
}

interface Template {
  id: number;
  name: string;
  remark: string | null;
  items: TemplateItem[];
}

interface DraftItem {
  key: number;
  accountId?: number;
  summary: string;
  direction: AccountDirection;
}

export function FinanceTemplatesPage() {
  const [data, setData] = useState<Template[]>([]);
  const [loading, setLoading] = useState(true);
  const [drawerVisible, setDrawerVisible] = useState(false);
  const [saving, setSaving] = useState(false);
  const [draftItems, setDraftItems] = useState<DraftItem[]>([]);
  const [form] = Form.useForm<{ name?: string; remark?: string }>();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setData(await get<Template[]>("/finance/voucher-templates"));
    } catch (error) {
      Notification.error({ title: "失败", content: error instanceof Error ? error.message : "加载失败" });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSave = async () => {
    const values = await form.validate().catch(() => null);
    if (!values) return;
    setSaving(true);
    try {
      await post("/finance/voucher-templates", {
        name: values.name ?? "",
        remark: values.remark || null,
        items: draftItems.map((item) => ({
          accountId: item.accountId ?? 0,
          summary: item.summary,
          direction: item.direction,
        })),
      });
      Notification.success({ title: "成功", content: "模板已创建" });
      setDrawerVisible(false);
      void load();
    } catch (error) {
      Notification.error({ title: "失败", content: error instanceof Error ? error.message : "保存失败" });
    } finally {
      setSaving(false);
    }
  };

  const remove = async (id: number) => {
    try {
      await del(`/finance/voucher-templates/${id}`);
      Notification.success({ title: "成功", content: "模板已删除" });
      void load();
    } catch (error) {
      Notification.error({ title: "失败", content: error instanceof Error ? error.message : "删除失败" });
    }
  };

  const columns: ColumnProps<Template>[] = [
    { title: "模板名称", dataIndex: "name", width: 180 },
    {
      title: "分录",
      dataIndex: "items",
      render: (items: TemplateItem[]) => (
        <div className="flex flex-col gap-1">
          {items.map((item, index) => (
            <div key={index} className="text-sm text-gray-700">
              <span className="mr-2 text-gray-400">{ACCOUNT_DIRECTIONS[item.direction]}</span>
              {item.accountCode} {item.accountName}
              <span className="ml-2 text-gray-500">{item.summary}</span>
            </div>
          ))}
        </div>
      ),
    },
    { title: "备注", dataIndex: "remark", width: 180, render: (value: string | null) => value ?? "-" },
    {
      title: "操作",
      dataIndex: "actions",
      fixed: "right" as const,
      width: 90,
      render: (_: unknown, record: Template) => (
        <Can permission="finance:template:write">
          <Popconfirm className="w-56" title="确认删除该模板？" onOk={() => remove(record.id)}>
            <Tooltip content="删除">
              <Button type="text" status="danger" icon={<IconDelete />} />
            </Tooltip>
          </Popconfirm>
        </Can>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-gray-800">凭证模板</h1>
      </div>
      <div className="flex items-center gap-2">
        <div className="ml-auto flex items-center gap-2">
          <Can permission="finance:template:write">
            <Tooltip content="新增模板">
              <Button
                icon={<IconPlus />}
                onClick={() => {
                  form.resetFields();
                  setDraftItems([
                    { key: 1, summary: "", direction: "debit" },
                    { key: 2, summary: "", direction: "credit" },
                  ]);
                  setDrawerVisible(true);
                }}
              />
            </Tooltip>
          </Can>
        </div>
      </div>
      <Table rowKey="id" columns={columns} data={data} pagination={false} loading={loading} scroll={{ x: 860 }} />

      <Drawer
        visible={drawerVisible}
        placement="right"
        width={640}
        title="新增凭证模板"
        unmountOnExit
        okText="保存"
        confirmLoading={saving}
        onOk={handleSave}
        onCancel={() => setDrawerVisible(false)}
      >
        <Form form={form} layout="vertical">
          <Form.Item label="模板名称" field="name" rules={[{ required: true, message: "请输入名称" }]}>
            <Input placeholder="如 收款-货款" allowClear />
          </Form.Item>
          <Form.Item label="备注" field="remark">
            <Input placeholder="可选" allowClear />
          </Form.Item>
        </Form>
        {draftItems.map((item, index) => (
          <div key={item.key} className="mb-2 grid grid-cols-12 items-end gap-2 rounded border border-gray-200 p-2">
            <div className="col-span-5">
              <div className="text-xs text-gray-500">科目 {index + 1}</div>
              <AccountPicker
                value={item.accountId}
                onChange={(value) =>
                  setDraftItems((prev) =>
                    prev.map((row) => (row.key === item.key ? { ...row, accountId: value } : row))
                  )
                }
              />
            </div>
            <div className="col-span-4">
              <div className="text-xs text-gray-500">摘要</div>
              <Input
                size="small"
                value={item.summary}
                onChange={(value) =>
                  setDraftItems((prev) => prev.map((row) => (row.key === item.key ? { ...row, summary: value } : row)))
                }
              />
            </div>
            <div className="col-span-2">
              <div className="text-xs text-gray-500">方向</div>
              <Select
                size="small"
                style={{ width: "100%" }}
                value={item.direction}
                onChange={(value) =>
                  setDraftItems((prev) =>
                    prev.map((row) => (row.key === item.key ? { ...row, direction: value as AccountDirection } : row))
                  )
                }
                options={ACCOUNT_DIRECTION_KEYS.map((key) => ({ label: ACCOUNT_DIRECTIONS[key], value: key }))}
              />
            </div>
            <div className="col-span-1">
              <Button
                type="text"
                status="danger"
                size="small"
                icon={<IconDelete />}
                onClick={() => setDraftItems((prev) => prev.filter((row) => row.key !== item.key))}
              />
            </div>
          </div>
        ))}
        <Button
          type="dashed"
          long
          icon={<IconPlus />}
          onClick={() => setDraftItems((prev) => [...prev, { key: Date.now(), summary: "", direction: "debit" }])}
        >
          添加分录
        </Button>
      </Drawer>
    </div>
  );
}
