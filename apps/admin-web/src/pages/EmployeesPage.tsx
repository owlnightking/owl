/**
 * 员工档案 —— 按 apps/admin-web/src/pages/SampleListPage.tsx 的样板改造（规范见 docs/frontend-rules.md 第五节）。
 *
 * 名单 + 行级操作：发放经验（grant）、档案详情（eye）、编辑档案（edit，权限 talent:employee:update）；
 * 没有新增 / 删除接口，因此操作行只有「导出」（权限 talent:employee:export，二次确认后按当前筛选全量导出 CSV）。
 * 发放规则：每个自然年按当前职级经验上限的三成发一次，同一人同年不可重复，已发放的行按钮禁用。
 * 结构：标题区（右侧导出）→ 筛选区（关键字 + 职级，搜索/重置贴最后一行最右）→ 列表区（Spin 点指示符、独立分页、
 * 左端固定「姓名」、右端固定「操作」、超长文本截断 + Tooltip）→ 档案详情/编辑右侧抽屉（EmployeeProfileDrawer）。
 */
import { useCallback, useEffect, useState } from "react";
import {
  Button,
  Input,
  Notification,
  Pagination,
  Popconfirm,
  Select,
  Spin,
  Table,
  Tag,
  Tooltip,
} from "@arco-design/web-react";
import { IconDownload, IconEdit, IconEye, IconGift, IconRefresh, IconSearch } from "@arco-design/web-react/icon";
import type { ColumnProps } from "@arco-design/web-react/es/Table";
import { GRADES } from "@owl/shared";
import { get, post } from "../api/client";
import { Can } from "../components/Can";
import { EmployeeProfileDrawer, type ProfileDrawerMode } from "../components/EmployeeProfileDrawer";
import { PersonName } from "../components/PersonName";

interface EmployeeItem {
  id: number;
  name: string;
  avatar: string | null;
  employeeNo: string | null;
  departmentName: string | null;
  grade: string;
  exp: number;
  expCap: number;
  grantedThisYear: boolean;
}

interface EmployeePageData {
  list: EmployeeItem[];
  pageNum: number;
  pageSize: number;
  total: number;
}

/** 职级筛选的取值；空串表示不带该条件 */
type GradeFilter = string;

interface EmployeeFilters {
  keyword: string;
  grade: GradeFilter;
}

interface GrantExpResult {
  amount: number;
  year: number;
}

const GRADE_ALL = "";
const EMPTY_FILTERS: EmployeeFilters = { keyword: "", grade: GRADE_ALL };
const DEFAULT_PAGE_SIZE = 10;
const PAGE_SIZE_OPTIONS = [10, 20, 50, 100];
// 列宽合计（姓名 fixed left + 操作 fixed right）：超过容器宽度就横向滚动，两端列始终可见。增删列时同步这个值
const TABLE_SCROLL_X = 1280;

const GRADE_OPTIONS: { label: string; value: GradeFilter }[] = [
  { label: "全部职级", value: GRADE_ALL },
  ...GRADES.map((grade) => ({ label: grade, value: grade })),
];

export function EmployeesPage() {
  const [data, setData] = useState<EmployeeItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [loading, setLoading] = useState(true);
  // draft 是正在编辑的条件，applied 是点过「搜索」后真正生效的条件
  const [draft, setDraft] = useState<EmployeeFilters>(EMPTY_FILTERS);
  const [applied, setApplied] = useState<EmployeeFilters>(EMPTY_FILTERS);
  // 档案抽屉：detail 只读 / edit 编辑本地扩展字段
  const [drawerMode, setDrawerMode] = useState<ProfileDrawerMode | null>(null);
  const [drawerEmployeeId, setDrawerEmployeeId] = useState<number | null>(null);

  const load = useCallback(async (currentPage: number, size: number, filters: EmployeeFilters) => {
    setLoading(true);
    try {
      const response = await get<EmployeePageData>("/talent/employees", {
        page: currentPage,
        pageSize: size,
        keyword: filters.keyword || undefined,
        grade: filters.grade || undefined,
      });
      setData(response.list);
      setTotal(response.total);
    } catch (error) {
      Notification.error({ title: "失败", content: error instanceof Error ? error.message : "加载失败" });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(page, pageSize, applied);
  }, [page, pageSize, applied, load]);

  const patchDraft = (patch: Partial<EmployeeFilters>) => {
    setDraft((prev) => ({ ...prev, ...patch }));
  };

  const handleSearch = () => {
    setApplied(draft);
    setPage(1);
  };

  const handleReset = () => {
    setDraft(EMPTY_FILTERS);
    setApplied(EMPTY_FILTERS);
    setPage(1);
  };

  const grantExp = async (record: EmployeeItem) => {
    try {
      const result = await post<GrantExpResult>(`/talent/employees/${record.id}/grant-exp`);
      Notification.success({
        title: "成功",
        content: `已发放 ${result.amount} 经验（${result.year} 年度）`,
      });
      // 删掉本页最后一条时回退一页，避免停在空页
      if (data.length === 1 && page > 1) {
        setPage(page - 1);
      } else {
        void load(page, pageSize, applied);
      }
    } catch (error) {
      Notification.error({ title: "失败", content: error instanceof Error ? error.message : "发放失败" });
    }
  };

  const openDrawer = (mode: ProfileDrawerMode, record: EmployeeItem) => {
    setDrawerMode(mode);
    setDrawerEmployeeId(record.id);
  };

  const closeDrawer = () => {
    setDrawerMode(null);
    setDrawerEmployeeId(null);
  };

  /** 按当前筛选条件请求后端 CSV，转 Blob 下载（含 BOM，Excel 直接打开不乱码） */
  const exportProfiles = async () => {
    try {
      const result = await get<{ filename: string; content: string }>("/talent/employees/export", {
        keyword: applied.keyword || undefined,
        grade: applied.grade || undefined,
      });
      const blob = new Blob([result.content], { type: "text/csv;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = result.filename;
      link.click();
      URL.revokeObjectURL(url);
      Notification.success({ title: "成功", content: `已导出 ${result.filename}` });
    } catch (error) {
      Notification.error({ title: "失败", content: error instanceof Error ? error.message : "导出失败" });
    }
  };

  const columns: ColumnProps<EmployeeItem>[] = [
    // 左侧固定列必须排在列首（表格库的通用约束）
    {
      title: "姓名",
      dataIndex: "name",
      fixed: "left" as const,
      width: 180,
      render: (_: unknown, record: EmployeeItem) => <PersonName name={record.name} avatarUrl={record.avatar} />,
    },
    {
      title: "工号",
      dataIndex: "employeeNo",
      width: 120,
      render: (value: string | null) => value ?? "-",
    },
    {
      title: "部门",
      dataIndex: "departmentName",
      width: 160,
      render: (value: string | null) =>
        value ? (
          <Tooltip content={value}>
            <span className="block max-w-[130px] truncate">{value}</span>
          </Tooltip>
        ) : (
          "-"
        ),
    },
    {
      title: "职级",
      dataIndex: "grade",
      width: 90,
      render: (value: string) => <Tag color="arcoblue">{value}</Tag>,
    },
    {
      title: "经验值 / 上限",
      dataIndex: "exp",
      width: 150,
      render: (_: unknown, record: EmployeeItem) => (
        <span className={record.exp >= record.expCap ? "text-green-600" : "text-gray-700"}>
          {record.exp} / {record.expCap}
        </span>
      ),
    },
    {
      title: "本年度经验",
      dataIndex: "grantedThisYear",
      width: 120,
      render: (value: boolean) => (value ? <Tag color="green">已发放</Tag> : <Tag color="gray">未发放</Tag>),
    },
    {
      title: "操作",
      dataIndex: "actions",
      fixed: "right" as const,
      width: 170,
      render: (_: unknown, record: EmployeeItem) => (
        <span className="flex items-center gap-1">
          <Tooltip content="档案详情">
            <Button type="text" icon={<IconEye />} onClick={() => openDrawer("detail", record)} />
          </Tooltip>
          <Can permission="talent:employee:update" fallback={<span />}>
            <Tooltip content="编辑档案">
              <Button type="text" icon={<IconEdit />} onClick={() => openDrawer("edit", record)} />
            </Tooltip>
          </Can>
          <Can permission="talent:employee:grant" fallback={<span className="text-gray-400">-</span>}>
            {record.grantedThisYear ? (
              <Tooltip content={`${new Date().getFullYear()} 年度已发放`}>
                <span className="text-gray-400">已发放</span>
              </Tooltip>
            ) : (
              <Tooltip content="发放经验">
                <Popconfirm
                  className="w-72"
                  title={`给 ${record.name}（${record.grade}）发放本年度经验？发放后同年不可重复。`}
                  onOk={() => grantExp(record)}
                >
                  <Button type="text" status="success" icon={<IconGift />} />
                </Popconfirm>
              </Tooltip>
            )}
          </Can>
        </span>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-4">
      {/* 1. 页面标题区：右侧为全量导出（按当前筛选，二次确认） */}
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-gray-800">员工档案</h1>
        <Can permission="talent:employee:export">
          <Popconfirm
            className="w-64"
            title="确认导出当前筛选条件下的全部员工档案？"
            onOk={() => {
              void exportProfiles();
            }}
          >
            <Tooltip content="导出档案">
              <Button icon={<IconDownload />} />
            </Tooltip>
          </Popconfirm>
        </Can>
      </div>

      {/* 2. 筛选区：条件网格 + 搜索/重置贴最后一行最右 */}
      <div className="grid grid-cols-4 gap-3">
        <Input
          placeholder="姓名 / 工号"
          style={{ width: "100%" }}
          value={draft.keyword}
          onChange={(value) => patchDraft({ keyword: value })}
          onPressEnter={handleSearch}
        />
        <Select
          placeholder="职级"
          style={{ width: "100%" }}
          value={draft.grade}
          onChange={(value) => patchDraft({ grade: value as GradeFilter })}
          options={GRADE_OPTIONS}
        />
        <div className="col-start-4 flex items-center justify-end gap-2">
          <Tooltip content="搜索">
            <Button type="primary" icon={<IconSearch />} onClick={handleSearch} />
          </Tooltip>
          <Tooltip content="重置">
            <Button icon={<IconRefresh />} onClick={handleReset} />
          </Tooltip>
        </div>
      </div>

      {/* 3. 列表区：Spin 点指示符 + 独立分页（只读名单，行级发放经验，无新增与批量操作） */}
      <div>
        {/* Spin 必须带 block：Arco 的 .arco-spin 是 display:inline-block，会按内容宽度收缩 */}
        <Spin loading={loading} dot block>
          <Table rowKey="id" columns={columns} data={data} pagination={false} scroll={{ x: TABLE_SCROLL_X }} />
        </Spin>
        <div className="mt-4 flex justify-end">
          <Pagination
            showTotal={(count) => `共 ${count} 条`}
            total={total}
            current={page}
            pageSize={pageSize}
            sizeCanChange
            sizeOptions={PAGE_SIZE_OPTIONS}
            onChange={(currentPage, currentSize) => {
              setPage(currentPage);
              setPageSize(currentSize);
            }}
            onPageSizeChange={(size) => {
              setPageSize(size);
              setPage(1);
            }}
          />
        </div>
      </div>

      {/* 档案详情 / 编辑右侧抽屉 */}
      <EmployeeProfileDrawer
        visible={drawerMode !== null}
        mode={drawerMode ?? "detail"}
        employeeId={drawerEmployeeId}
        onClose={closeDrawer}
        onSaved={() => {
          void load(page, pageSize, applied);
        }}
      />
    </div>
  );
}
