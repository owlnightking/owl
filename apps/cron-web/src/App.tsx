import { Navigate, Route, Routes } from "react-router-dom";
import { UsageTracker } from "@owl/usage-tracker";
import { AuthGuard } from "./components/AuthGuard";
import { RequirePermission } from "./components/RequirePermission";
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
          <Route
            path="/home"
            element={
              <RequirePermission permission="cron:home:view">
                <DashboardPage />
              </RequirePermission>
            }
          />
          <Route
            path="/tasks"
            element={
              <RequirePermission permission="cron:task:read">
                <TasksPage />
              </RequirePermission>
            }
          />
          <Route
            path="/logs"
            element={
              <RequirePermission permission="cron:log:read">
                <LogsPage />
              </RequirePermission>
            }
          />
        </Route>
        <Route path="*" element={<Navigate to="/home" replace />} />
      </Routes>
    </>
  );
}

function App() {
  return (
    <AuthGuard>
      <AppRoutes />
    </AuthGuard>
  );
}

export default App;
