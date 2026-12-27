import { Layout as ArcoLayout, Menu, Breadcrumb } from "@arco-design/web-react";
import {
  IconHome,
  IconEye,
  IconBulb,
  IconList,
  IconTool,
  IconCalendar,
  IconFile,
  IconMenuFold,
  IconMenuUnfold,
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

/** 门户首页菜单 key（区别于 basename=/owl 下的路径，避免被 startsWith 误选中） */
export const PORTAL_HOME_MENU_KEY = "portal-home";

/**
 * 跳到门户首页（点 Logo 进入的 `/`）。
 * 子应用 basename=/owl，`navigate("/")` 只会到 /owl/；需改主应用 history。
 */
function goToPortalHome() {
  window.history.pushState(null, "", "/");
  window.dispatchEvent(new PopStateEvent("popstate"));
}

export const OWL_SIDER_ITEMS: SiderItem[] = [
  { key: "/workbench", label: "工作台", icon: <IconHome />, permission: "owl:workbench:view" },
  { key: "/cid", label: "CID", icon: <IconBulb />, permission: "ipd:product-line:read" },
  { key: "/ipd", label: "IPD", icon: <IconEye />, permission: "ipd:product-line:read" },
  { key: "/gtm", label: "GTM", icon: <IconList />, permission: "gtm:campaign:read" },
  { key: "/voc", label: "VOC", icon: <IconTool />, permission: "voc:ticket:read" },
  { key: "/isc", label: "ISC", icon: <IconFile />, permission: "isc:supplier:read" },
];

export const CRON_SIDER_ITEMS: SiderItem[] = [
  { key: "/home", label: "任务中心", icon: <IconHome /> },
  { key: "/tasks", label: "任务列表", icon: <IconCalendar /> },
  { key: "/logs", label: "执行日志", icon: <IconFile /> },
  { key: "/settings", label: "系统设置", icon: <IconTool /> },
];

interface LayoutProps {
  siderItems: SiderItem[];
}

export function Layout({ siderItems }: LayoutProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const permissions = useAuthStore((s) => s.user?.permissions);

  const [collapsed, setCollapsed] = useState(() => {
    const saved = localStorage.getItem("sider-collapsed");
    return saved ? JSON.parse(saved) : false;
  });

  useEffect(() => {
    localStorage.setItem("sider-collapsed", JSON.stringify(collapsed));
  }, [collapsed]);

  const visibleItems = useMemo(() => filterMenuByPermission(siderItems, permissions), [siderItems, permissions]);

  const selectedKey =
    visibleItems.find((item) => item.key !== PORTAL_HOME_MENU_KEY && location.pathname.startsWith(item.key))?.key ??
    "/workbench";
  const selectedItem = visibleItems.find((item) => item.key === selectedKey);

  const breadcrumbItems = [
    { key: "home", path: "/", label: "首页" },
    ...(selectedItem ? [{ key: "current", path: selectedItem.key, label: selectedItem.label }] : []),
  ];

  const trigger = (
    <div className="flex h-12 cursor-pointer items-center justify-center border-t border-gray-100 hover:bg-gray-50">
      {collapsed ? <IconMenuUnfold /> : <IconMenuFold />}
    </div>
  );

  const handleMenuClick = (key: string) => {
    if (key === PORTAL_HOME_MENU_KEY) {
      goToPortalHome();
      return;
    }
    navigate(key);
  };

  return (
    <ArcoLayout style={{ height: "calc(100vh - 66px)" }}>
      <Sider width={200} theme="light" collapsed={collapsed} onCollapse={setCollapsed} trigger={trigger} collapsible>
        <Menu theme="light" selectedKeys={[selectedKey]} onClickMenuItem={handleMenuClick} style={{ width: "100%" }}>
          {visibleItems.map((item) => (
            <Menu.Item key={item.key}>
              {item.icon}
              <span>{item.label}</span>
            </Menu.Item>
          ))}
        </Menu>
      </Sider>

      <Content className="flex flex-col overflow-auto bg-gray-50 p-3">
        <div className="mb-3">
          <Breadcrumb className="m-0">
            {breadcrumbItems.map((item, index) => (
              <Breadcrumb.Item key={item.key}>
                {index < breadcrumbItems.length - 1 ? (
                  <span
                    className="cursor-pointer text-gray-400 hover:text-blue-600"
                    onClick={() => (item.path === "/" ? goToPortalHome() : navigate(item.path))}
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
        <div className="flex-1 overflow-auto rounded-lg bg-white p-6">
          <Outlet />
        </div>
      </Content>
    </ArcoLayout>
  );
}
