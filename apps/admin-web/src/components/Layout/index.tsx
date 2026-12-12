import { Layout as ArcoLayout, Menu, Breadcrumb } from "@arco-design/web-react";
import {
  IconHome,
  IconSettings,
  IconSafe,
  IconFile,
  IconEye,
  IconList,
  IconTool,
  IconCalendar,
  IconMenuFold,
  IconMenuUnfold,
  IconBook,
  IconApps,
  IconUserGroup,
} from "@arco-design/web-react/icon";
import { Outlet, useNavigate, useLocation } from "react-router-dom";
import { useState, useEffect, useMemo } from "react";
import { filterMenuByPermission } from "@owl/permission";
import { useAuthStore } from "../../store/auth";

const { Sider, Content } = ArcoLayout;

export interface SiderItem {
  key: string;
  label: string;
  icon?: React.ReactNode;
  permission?: string;
  children?: SiderItem[];
}

export const ADMIN_SIDER_ITEMS: SiderItem[] = [
  { key: "/home", label: "概览", icon: <IconHome /> },
  // 设计样张：新增列表页的模板，内置示例数据（见 docs/frontend-rules.md 第五节）
  { key: "/sample-list", label: "样板页", icon: <IconApps /> },
  {
    key: "finance",
    label: "财务中心",
    icon: <IconSafe />,
    children: [
      { key: "/finance/vouchers", label: "凭证管理", permission: "finance:voucher:read" },
      { key: "/finance/accounts", label: "科目表", permission: "finance:account:read" },
      { key: "/finance/voucher-templates", label: "凭证模板", permission: "finance:template:read" },
      { key: "/finance/cashier", label: "资金出纳", permission: "finance:cashier:read" },
      { key: "/finance/expense", label: "报销与借款", permission: "finance:expense:read" },
      { key: "/finance/ledger", label: "账簿", permission: "finance:ledger:read" },
      { key: "/finance/reports", label: "报表", permission: "finance:report:read" },
      { key: "/finance/opening", label: "期初建账", permission: "finance:opening:read" },
    ],
  },
  {
    key: "system",
    label: "系统管理",
    icon: <IconSettings />,
    children: [
      { key: "/users", label: "用户管理", permission: "system:user:read" },
      { key: "/permissions", label: "权限配置", permission: "system:permission:read" },
      { key: "/field-config", label: "字段配置", permission: "system:field:read" },
      { key: "/system/exchange-rates", label: "汇率管理", permission: "exchange-rate:rate:read" },
    ],
  },
  {
    key: "audit",
    label: "日志中心",
    icon: <IconSafe />,
    children: [
      { key: "/audit-logs", label: "操作日志", permission: "system:audit:read" },
      { key: "/system-logs", label: "系统日志", permission: "system:log:read" },
    ],
  },
];

/** 业务中台侧栏：文档 / 认可 / 人才三中心（与管理后台分壳，共用 admin-web 构建） */
export const MID_SIDER_ITEMS: SiderItem[] = [
  {
    key: "docs",
    label: "文档中心",
    icon: <IconBook />,
    children: [{ key: "/md-docs", label: "文档列表", permission: "md-doc:md-doc:read" }],
  },
  {
    key: "recognition",
    label: "认可中心",
    icon: <IconEye />,
    children: [
      { key: "/recognition/badges", label: "徽章管理", permission: "recognition:badge:read" },
      { key: "/recognition/list", label: "认可管理", permission: "recognition:recognition:read" },
      { key: "/recognition/products", label: "商品管理", permission: "recognition:product:read" },
      { key: "/recognition/exchange", label: "兑换单管理", permission: "recognition:exchange:read" },
    ],
  },
  {
    key: "talent",
    label: "人才中心",
    icon: <IconUserGroup />,
    children: [
      { key: "/talent/promotions", label: "人员晋升", permission: "talent:promotion:read" },
      { key: "/talent/employees", label: "员工档案", permission: "talent:employee:read" },
      { key: "/talent/recruit-requirements", label: "招聘需求", permission: "talent:recruit:read" },
      { key: "/talent/candidates", label: "候选人", permission: "talent:candidate:read" },
      { key: "/talent/attendance", label: "考勤", permission: "talent:attendance:read" },
      { key: "/talent/performance", label: "绩效与奖惩", permission: "talent:performance:read" },
      { key: "/talent/transfers", label: "异动记录", permission: "talent:transfer:read" },
      { key: "/talent/announcements", label: "行政公告", permission: "talent:announcement:read" },
    ],
  },
];

export const OWL_SIDER_ITEMS: SiderItem[] = [
  { key: "/home", label: "工作台首页", icon: <IconEye /> },
  { key: "/orders", label: "订单管理", icon: <IconList /> },
  { key: "/products", label: "商品管理", icon: <IconFile /> },
  { key: "/settings", label: "系统设置", icon: <IconTool /> },
];

export const CRON_SIDER_ITEMS: SiderItem[] = [
  { key: "/home", label: "任务中心", icon: <IconHome /> },
  { key: "/tasks", label: "任务列表", icon: <IconCalendar /> },
  { key: "/logs", label: "执行日志", icon: <IconFile /> },
  { key: "/settings", label: "系统设置", icon: <IconTool /> },
];

interface LayoutProps {
  siderItems: SiderItem[];
  hidePermissionFilter?: boolean;
  /** 当前路径无匹配菜单时的回退选中项（中台默认落文档列表） */
  fallbackSelectedKey?: string;
}

function findSelectedKey(pathname: string, items: SiderItem[]): string | null {
  for (const item of items) {
    if (item.children) {
      const child = findSelectedKey(pathname, item.children);
      if (child) return child;
    } else if (pathname.startsWith(item.key)) {
      return item.key;
    }
  }
  return null;
}

function findParentKey(selectedKey: string, items: SiderItem[]): string | undefined {
  for (const item of items) {
    if (item.children?.some((c) => c.key === selectedKey)) return item.key;
  }
  return undefined;
}

export function Layout({ siderItems, hidePermissionFilter, fallbackSelectedKey = "/home" }: LayoutProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const permissions = useAuthStore((s) => s.user?.permissions);

  const [collapsed, setCollapsed] = useState(() => {
    const saved = localStorage.getItem("sider-collapsed");
    return saved ? JSON.parse(saved) : false;
  });

  const [openKeys, setOpenKeys] = useState<string[]>([]);

  useEffect(() => {
    localStorage.setItem("sider-collapsed", JSON.stringify(collapsed));
  }, [collapsed]);

  const visibleItems = useMemo(() => {
    if (hidePermissionFilter) return siderItems;
    return filterMenuByPermission(siderItems, permissions);
  }, [siderItems, permissions, hidePermissionFilter]);

  const selectedKey = findSelectedKey(location.pathname, visibleItems) ?? fallbackSelectedKey;
  const parentKey = findParentKey(selectedKey, visibleItems);

  // 路由切换时只展开当前选中项所属的一级菜单（手风琴：同时最多一个）
  useEffect(() => {
    if (!parentKey) return;
    setOpenKeys((prev) => (prev.length === 1 && prev[0] === parentKey ? prev : [parentKey]));
  }, [parentKey]);

  const breadcrumbItems = [
    { key: "home", path: "/", label: "首页" },
    ...(parentKey
      ? [{ key: parentKey, path: "", label: visibleItems.find((i) => i.key === parentKey)?.label ?? "" }]
      : []),
    { key: "current", path: selectedKey, label: findLabel(selectedKey, visibleItems) ?? "" },
  ];

  const trigger = (
    <div className="flex h-12 cursor-pointer items-center justify-center border-t border-gray-100 hover:bg-gray-50">
      {collapsed ? <IconMenuUnfold /> : <IconMenuFold />}
    </div>
  );

  function renderMenuItems(items: SiderItem[]) {
    return items.map((item) => {
      if (item.children) {
        return (
          <Menu.SubMenu
            key={item.key}
            title={
              <span>
                {item.icon}
                <span>{item.label}</span>
              </span>
            }
          >
            {renderMenuItems(item.children)}
          </Menu.SubMenu>
        );
      }
      return (
        <Menu.Item key={item.key}>
          {item.icon}
          <span>{item.label}</span>
        </Menu.Item>
      );
    });
  }

  return (
    <ArcoLayout style={{ height: "calc(100vh - 66px)" }}>
      <Sider width={200} theme="light" collapsed={collapsed} onCollapse={setCollapsed} trigger={trigger} collapsible>
        <Menu
          theme="light"
          accordion
          selectedKeys={[selectedKey]}
          openKeys={collapsed ? [] : openKeys}
          onClickSubMenu={(_key, nextOpenKeys) => setOpenKeys(nextOpenKeys)}
          onClickMenuItem={(key) => navigate(key)}
          style={{ width: "100%" }}
        >
          {renderMenuItems(visibleItems)}
        </Menu>
      </Sider>

      {/* min-w-0 必加：Content 是 ArcoLayout（flex row）的子项，默认 min-width:auto 会按内容宽度计算，
          宽表格会把 Content 撑开、横向滚动条落到整页上而不是列表里 */}
      <Content className="flex min-w-0 flex-col overflow-auto bg-gray-50 p-3">
        <div className="mb-3">
          <Breadcrumb className="m-0">
            {breadcrumbItems.map((item, index) => (
              <Breadcrumb.Item key={item.key}>
                {index < breadcrumbItems.length - 1 ? (
                  <span
                    className="cursor-pointer text-gray-400 hover:text-blue-600"
                    onClick={() => item.path && navigate(item.path)}
                  >
                    {item.label}
                  </span>
                ) : (
                  <span className="text-gray-700">{item.label}</span>
                )}
              </Breadcrumb.Item>
            ))}
          </Breadcrumb>
        </div>
        <div className="min-w-0 flex-1 overflow-auto rounded-lg bg-white p-6">
          <Outlet />
        </div>
      </Content>
    </ArcoLayout>
  );
}

function findLabel(key: string, items: SiderItem[]): string | null {
  for (const item of items) {
    if (item.key === key) return item.label;
    if (item.children) {
      const found = findLabel(key, item.children);
      if (found) return found;
    }
  }
  return null;
}
