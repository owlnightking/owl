import {
  Layout as ArcoLayout,
  Menu,
  Avatar,
  Badge,
  Button,
  Dropdown,
  Notification,
  Drawer,
} from "@arco-design/web-react";
import {
  IconNotification,
  IconPoweroff,
  IconUser,
  IconSettings,
  IconDesktop,
  IconClockCircle,
  IconApps,
  IconHome,
} from "@arco-design/web-react/icon";
import { Outlet, useNavigate, useLocation } from "react-router-dom";
import { useState, useEffect, useMemo } from "react";
import { hasAppAccess } from "@owl/permission";
import { useAuthStore } from "../../store/auth";
import owlLogo from "../../assets/owl-logo.png";

const { Header, Content } = ArcoLayout;

export interface AppModule {
  key: string;
  name: string;
  path: string;
  icon: React.ReactNode;
}

export const APP_MODULES: AppModule[] = [
  // 门户首页与 Logo 同源（path=/），无应用权限门槛，始终展示
  { key: "home", name: "首页", path: "/", icon: <IconHome /> },
  { key: "owl", name: "业务前台", path: "/owl", icon: <IconDesktop /> },
  { key: "mid", name: "业务中台", path: "/mid", icon: <IconApps /> },
  { key: "cron", name: "定时任务", path: "/cron", icon: <IconClockCircle /> },
  { key: "admin", name: "管理后台", path: "/admin", icon: <IconSettings /> },
];

export function Layout() {
  const navigate = useNavigate();
  const location = useLocation();
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const permissions = user?.permissions;

  const [messageDrawerVisible, setMessageDrawerVisible] = useState(false);

  useEffect(() => {
    window.__OWL_PORTAL__ = true;
  }, []);

  // `/` → home；`/owl/...` → owl
  const currentApp = location.pathname.split("/")[1] || "home";

  // 有任一模块权限即展示 Tab（超管经 hasAppAccess 放行）；无权限模块本身不渲染；首页始终可见
  const visibleModules = useMemo(
    () => APP_MODULES.filter((app) => app.key === "home" || hasAppAccess(permissions, app.key)),
    [permissions]
  );

  const handleLogout = async () => {
    await logout();
    Notification.success({ title: "操作成功", content: "已退出登录" });
    window.location.href = "/api/auth/feishu/login?redirect=%2F";
  };

  const handleSwitchApp = (path: string) => {
    navigate(path);
  };

  return (
    <ArcoLayout className="h-screen">
      <Header
        data-portal-header="true"
        className="flex items-center justify-between border-b border-gray-200 bg-white px-6"
        style={{ height: 66 }}
      >
        {/* 左侧 Logo */}
        <button onClick={() => navigate("/")} className="flex items-center gap-2 hover:opacity-80">
          <img src={owlLogo} alt="Owl Logo" className="h-10 w-10 rounded-xl object-cover" />
          <span className="text-lg font-semibold text-gray-800">Owl</span>
        </button>

        {/* 中间模块导航：只要有可访问模块就显示 Tab（含仅勾选业务前台的场景） */}
        {visibleModules.length > 0 && (
          <nav className="flex items-center" data-portal-app-nav="true">
            {visibleModules.map((app) => (
              <button
                key={app.key}
                onClick={() => handleSwitchApp(app.path)}
                className={`flex items-center gap-1 px-5 text-sm transition-colors ${
                  currentApp === app.key ? "bg-blue-500 text-white" : "text-gray-600 hover:bg-gray-50"
                }`}
                style={{ height: 66 }}
              >
                {app.icon}
                <span>{app.name}</span>
              </button>
            ))}
          </nav>
        )}

        {/* 右侧消息和用户信息 */}
        <div className="flex items-center gap-4">
          <Badge count={0} dot>
            <Button type="text" shape="circle" onClick={() => setMessageDrawerVisible(true)}>
              <IconNotification className="text-lg text-gray-400" />
            </Button>
          </Badge>

          <Dropdown
            droplist={
              <Menu>
                <Menu.Item key="profile">
                  <IconUser className="mr-2" />
                  个人中心
                </Menu.Item>
                <Menu.Item key="logout" onClick={handleLogout}>
                  <IconPoweroff className="mr-2" />
                  退出登录
                </Menu.Item>
              </Menu>
            }
          >
            <div className="flex cursor-pointer items-center gap-2">
              {user?.avatarUrl ? (
                <Avatar size={32} shape="circle">
                  <img src={user.avatarUrl} alt={user.name} />
                </Avatar>
              ) : (
                <Avatar size={32} shape="circle" className="bg-blue-500">
                  {user?.name?.[0] ?? "U"}
                </Avatar>
              )}
              <span className="text-sm text-gray-600">{user?.name ?? "用户"}</span>
            </div>
          </Dropdown>
        </div>
      </Header>

      <Content className="h-[calc(100vh-66px)]">
        <Outlet />
      </Content>

      <Drawer
        title="消息通知"
        visible={messageDrawerVisible}
        onCancel={() => setMessageDrawerVisible(false)}
        width={400}
      >
        <div className="text-center text-gray-400">暂无消息</div>
      </Drawer>
    </ArcoLayout>
  );
}
