import { Navigate, Route, Routes } from "react-router-dom";
import { UsageTracker } from "@owl/usage-tracker";
import { qiankunWindow } from "vite-plugin-qiankun/dist/helper";
import { AuthGuard } from "./components/AuthGuard";
import { Layout, CRON_SIDER_ITEMS } from "./components/Layout";
import { DashboardPage } from "./pages/DashboardPage";
import { TasksPage } from "./pages/TasksPage";
import { LogsPage } from "./pages/LogsPage";
import { USAGE_ROUTES } from "./usage/routes";

function AppRoutes() {
  return (
    <>
      <UsageTracker app="cron-web" routes={USAGE_ROUTES} />
      <Routes>
        <Route path="/" element={<Navigate to="/home" replace />} />
        <Route element={<Layout siderItems={CRON_SIDER_ITEMS} />}>
          <Route path="/home" element={<DashboardPage />} />
          <Route path="/tasks" element={<TasksPage />} />
          <Route path="/logs" element={<LogsPage />} />
        </Route>
        <Route path="*" element={<Navigate to="/home" replace />} />
      </Routes>
    </>
  );
}

function App() {
  if (qiankunWindow.__POWERED_BY_QIANKUN__) {
    return <AppRoutes />;
  }

  return (
    <AuthGuard>
      <AppRoutes />
    </AuthGuard>
  );
}

export default App;
