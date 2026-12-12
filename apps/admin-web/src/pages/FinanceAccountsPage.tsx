/**
 * 科目表 —— 树形展示（code 排序）+ 新增/编辑抽屉。编码唯一、有下级自动转非明细；
 * 编辑只允许改名称/停用/辅助核算/备注（结构变更走新增）。
 */
import { useCallback, useEffect, useState } from "react";
import { Button, Drawer, Form, Input, Notification, Select, Table, Tag, Tooltip } from "@arco-design/web-react";
import { IconEdit, IconPlus, IconSearch } from "@arco-design/web-react/icon";
import type { ColumnProps } from "@arco-design/web-react/es/Table";
import {
  ACCOUNT_CATEGORIES,
  ACCOUNT_CATEGORY_KEYS,
  ACCOUNT_DIRECTIONS,
  ACCOUNT_DIRECTION_KEYS,
  AUX_TYPES,
  AUX_TYPE_KEYS,
  type AccountCategory,
  type AccountDirection,
  type AuxType,
} from "@owl/shared";
import { get, post, put } from "../api/client";
import { Can } from "../components/Can";

interface AccountNode {
  id: number;
  code: string;
  name: string;
  parentId: number | null;
  direction: AccountDirection;
  category: AccountCategory;
  isLeaf: boolean;
  auxTypes: AuxType[];
  enabled: boolean;
  remark: string | null;
  children?: AccountNode[];
}

interface AccountFormValues {
  code?: string;
  name?: string;
  parentId?: number | null;
  direction?: AccountDirection;
  category?: AccountCategory;
  auxTypes?: AuxType[];
  remark?: string | null;
  enabled?: boolean;
}

type DrawerMode = "create" | "edit";

const CATEGORY_COLOR: Record<AccountCategory, string> = {
  asset: "arcoblue",
  liability: "orange",
  equity: "purple",
  cost: "cyan",
  profit: "green",
};

export function FinanceAccountsPage() {
  const [tree, setTree] = useState<AccountNode[]>([]);
  const [flat, setFlat] = useState<AccountNode[]>([]);
  const [loading, setLoading] = useState(true);
  const [keyword, setKeyword] = useState("");
  const [drawerMode, setDrawerMode] = useState<DrawerMode | null>(null);
  const [current, setCurrent] = useState<AccountNode | null>(null);
  const [form] = Form.useForm<AccountFormValues>();

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [treeData, flatData] = await Promise.all([
        get<AccountNode[]>("/finance/accounts"),
        get<AccountNode[]>("/finance/accounts/flat"),
      ]);
      setTree(treeData);
      setFlat(flatData);
    } catch (error) {
      Notification.error({ title: "失败", content: error instanceof Error ? error.message : "加载失败" });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const openDrawer = (mode: DrawerMode, record?: AccountNode) => {
    setDrawerMode(mode);
    setCurrent(record ?? null);
    form.resetFields();
    if (mode === "edit" && record) {
      form.setFieldsValue({
        name: record.name,
        auxTypes: record.auxTypes,
        remark: record.remark,
        enabled: record.enabled,
      });
    } else {
      form.setFieldsValue({ direction: "debit", category: "asset", auxTypes: [] });
    }
  };

  const handleSave = async () => {
    const values = await form.validate().catch(() => null);
    if (!values) return;
    try {
      if (drawerMode === "edit" && current) {
        await put(`/finance/accounts/${current.id}`, {
          name: values.name,
          auxTypes: values.auxTypes ?? [],
          remark: values.remark ?? null,
          enabled: values.enabled !== ("no" as unknown as boolean),
        });
        Notification.success({ title: "成功", content: "科目已保存" });
      } else {
        await post("/finance/accounts", {
          ...values,
          parentId: values.parentId ?? null,
          auxTypes: values.auxTypes ?? [],
        });
        Notification.success({ title: "成功", content: "科目已新增" });
      }
      setDrawerMode(null);
      void load();
    } catch (error) {
      Notification.error({ title: "失败", content: error instanceof Error ? error.message : "保存失败" });
    }
  };

  const columns: ColumnProps<AccountNode>[] = [
    {
      title: "编码",
      dataIndex: "code",
      width: 120,
      render: (value: string) => <span className="font-mono text-gray-800">{value}</span>,
    },
    {
      title: "名称",
      dataIndex: "name",
      width: 220,
      render: (value: string) => (
        <Tooltip content={value}>
          <span className="block max-w-[190px] truncate">{value}</span>
        </Tooltip>
      ),
    },
    {
      title: "方向",
      dataIndex: "direction",
      width: 80,
      render: (value: AccountDirection) => <Tag>{ACCOUNT_DIRECTIONS[value]}</Tag>,
    },
    {
      title: "类别",
      dataIndex: "category",
      width: 90,
      render: (value: AccountCategory) => <Tag color={CATEGORY_COLOR[value]}>{ACCOUNT_CATEGORIES[value]}</Tag>,
    },
    {
      title: "辅助核算",
      dataIndex: "auxTypes",
      width: 160,
      render: (value: AuxType[]) =>
        value.length ? <span className="text-gray-600">{value.map((item) => AUX_TYPES[item]).join("、")}</span> : "-",
    },
    {
      title: "状态",
      dataIndex: "enabled",
      width: 90,
      render: (value: boolean) => (value ? <Tag color="green">启用</Tag> : <Tag color="gray">停用</Tag>),
    },
    {
      title: "操作",
      dataIndex: "actions",
      fixed: "right" as const,
      width: 90,
      render: (_: unknown, record: AccountNode) => (
        <Can permission="finance:account:write">
          <Tooltip content="编辑">
            <Button type="text" icon={<IconEdit />} onClick={() => openDrawer("edit", record)} />
          </Tooltip>
        </Can>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-gray-800">科目表</h1>
      </div>

      <div className="grid grid-cols-4 gap-3">
        <Input placeholder="编码 / 名称" style={{ width: "100%" }} value={keyword} onChange={setKeyword} allowClear />
        <div className="col-start-4 flex items-center justify-end gap-2">
          <Tooltip content="搜索">
            <Button type="primary" icon={<IconSearch />} />
          </Tooltip>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <div className="ml-auto flex items-center gap-2">
          <Can permission="finance:account:write">
            <Tooltip content="新增科目">
              <Button icon={<IconPlus />} onClick={() => openDrawer("create")} />
            </Tooltip>
          </Can>
        </div>
      </div>

      <Table
        rowKey="id"
        columns={columns}
        data={keyword ? flat.filter((item) => item.code.includes(keyword) || item.name.includes(keyword)) : tree}
        pagination={false}
        loading={loading}
        scroll={{ x: 960 }}
      />

      <Drawer
        visible={drawerMode !== null}
        placement="right"
        width={520}
        title={drawerMode === "edit" ? "编辑科目" : "新增科目"}
        unmountOnExit
        okText="保存"
        onOk={handleSave}
        onCancel={() => setDrawerMode(null)}
      >
        <Form form={form} layout="vertical">
          {drawerMode === "create" ? (
            <>
              <Form.Item label="编码" field="code" rules={[{ required: true, message: "请输入编码" }]}>
                <Input placeholder="4-8 位数字，如 100201" allowClear />
              </Form.Item>
              <Form.Item label="上级科目" field="parentId">
                <Select
                  allowClear
                  showSearch
                  filterOption
                  placeholder="留空为一级科目"
                  style={{ width: "100%" }}
                  options={flat.map((item) => ({ label: `${item.code} ${item.name}`, value: item.id }))}
                />
              </Form.Item>
            </>
          ) : (
            <Form.Item label="编码" field="code">
              <Input value={current?.code} disabled />
            </Form.Item>
          )}
          <Form.Item label="名称" field="name" rules={[{ required: true, message: "请输入名称" }]}>
            <Input placeholder="科目名称" allowClear />
          </Form.Item>
          {drawerMode === "create" ? (
            <div className="grid grid-cols-2 gap-3">
              <Form.Item label="方向" field="direction" rules={[{ required: true, message: "请选择方向" }]}>
                <Select style={{ width: "100%" }}>
                  {ACCOUNT_DIRECTION_KEYS.map((key) => (
                    <Select.Option key={key} value={key}>
                      {ACCOUNT_DIRECTIONS[key]}
                    </Select.Option>
                  ))}
                </Select>
              </Form.Item>
              <Form.Item label="类别" field="category" rules={[{ required: true, message: "请选择类别" }]}>
                <Select style={{ width: "100%" }}>
                  {ACCOUNT_CATEGORY_KEYS.map((key) => (
                    <Select.Option key={key} value={key}>
                      {ACCOUNT_CATEGORIES[key]}
                    </Select.Option>
                  ))}
                </Select>
              </Form.Item>
            </div>
          ) : null}
          <Form.Item label="辅助核算" field="auxTypes">
            <Select mode="multiple" allowClear placeholder="可选" style={{ width: "100%" }}>
              {AUX_TYPE_KEYS.map((key) => (
                <Select.Option key={key} value={key}>
                  {AUX_TYPES[key]}
                </Select.Option>
              ))}
            </Select>
          </Form.Item>
          {drawerMode === "edit" ? (
            <Form.Item label="启用" field="enabled">
              <Select style={{ width: "100%" }}>
                <Select.Option value="yes">启用</Select.Option>
                <Select.Option value="no">停用</Select.Option>
              </Select>
            </Form.Item>
          ) : null}
          <Form.Item label="备注" field="remark">
            <Input placeholder="可选" allowClear />
          </Form.Item>
        </Form>
      </Drawer>
    </div>
  );
}
