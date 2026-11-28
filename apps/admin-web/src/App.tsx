import { Navigate, Outlet, Route, Routes } from "react-router-dom";
import { UsageTracker } from "@owl/usage-tracker";
import { AuthGuard } from "./components/AuthGuard";
import { RequirePermission } from "./components/RequirePermission";
import { Layout, ADMIN_SIDER_ITEMS } from "./components/Layout";
import { USAGE_ROUTES } from "./usage/routes";
import { HomePage } from "./pages/HomePage";
import { UsersPage } from "./pages/UsersPage";
import { PermissionsPage } from "./pages/PermissionsPage";
import { AuditLogsPage } from "./pages/AuditLogsPage";
import { SystemLogsPage } from "./pages/SystemLogsPage";
import { FieldConfigPage } from "./pages/FieldConfigPage";
import { MockLoginPage } from "./pages/MockLoginPage";
import { BadgesPage } from "./pages/BadgesPage";
import { RecognitionsPage } from "./pages/RecognitionsPage";
import { ExchangeOrdersPage } from "./pages/ExchangeOrdersPage";
import { ProductsPage } from "./pages/ProductsPage";
import { MdDocsPage } from "./pages/MdDocsPage";
import { MdDocEditorPage } from "./pages/MdDocEditorPage";
import { MdDocPreviewPage } from "./pages/MdDocPreviewPage";
import { SampleListPage } from "./pages/SampleListPage";
import { ExchangeRatesPage } from "./pages/ExchangeRatesPage";
import { PromotionsPage } from "./pages/PromotionsPage";
import { EmployeesPage } from "./pages/EmployeesPage";
import { AnnouncementsPage } from "./pages/AnnouncementsPage";
import { AnnouncementEditorPage } from "./pages/AnnouncementEditorPage";
import { AnnouncementPreviewPage } from "./pages/AnnouncementPreviewPage";

function AppRoutes() {
  return (
    <>
      <UsageTracker app="admin-web" routes={USAGE_ROUTES} />
      <Routes>
        <Route path="/mock-login" element={<MockLoginPage />} />
        <Route path="/" element={<Navigate to="/home" replace />} />
        <Route element={<Layout siderItems={ADMIN_SIDER_ITEMS} />}>
          <Route path="/home" element={<HomePage />} />
          <Route
            path="/users"
            element={
              <RequirePermission permission="system:user:read">
                <UsersPage />
              </RequirePermission>
            }
          />
          <Route
            path="/permissions"
            element={
              <RequirePermission permission="system:permission:read">
                <PermissionsPage />
              </RequirePermission>
            }
          />
          <Route
            path="/audit-logs"
            element={
              <RequirePermission permission="system:audit:read">
                <AuditLogsPage />
              </RequirePermission>
            }
          />
          <Route
            path="/system-logs"
            element={
              <RequirePermission permission="system:log:read">
                <SystemLogsPage />
              </RequirePermission>
            }
          />
          <Route
            path="/field-config"
            element={
              <RequirePermission permission="system:field:read">
                <FieldConfigPage />
              </RequirePermission>
            }
          />
          <Route
            path="/recognition/badges"
            element={
              <RequirePermission permission="recognition:badge:read">
                <BadgesPage />
              </RequirePermission>
            }
          />
          <Route
            path="/recognition/list"
            element={
              <RequirePermission permission="recognition:recognition:read">
                <RecognitionsPage />
              </RequirePermission>
            }
          />
          <Route
            path="/recognition/exchange"
            element={
              <RequirePermission permission="recognition:exchange:read">
                <ExchangeOrdersPage />
              </RequirePermission>
            }
          />
          <Route
            path="/recognition/products"
            element={
              <RequirePermission permission="recognition:product:read">
                <ProductsPage />
              </RequirePermission>
            }
          />
          <Route
            element={
              <RequirePermission permission="md-doc:md-doc:read">
                <Outlet />
              </RequirePermission>
            }
          >
            <Route path="/md-docs" element={<MdDocsPage />} />
            <Route path="/md-docs/new" element={<MdDocEditorPage />} />
            <Route path="/md-docs/:id/edit" element={<MdDocEditorPage />} />
            <Route path="/md-docs/:id/preview" element={<MdDocPreviewPage />} />
          </Route>
          <Route path="/sample-list" element={<SampleListPage />} />
          <Route
            path="/system/exchange-rates"
            element={
              <RequirePermission permission="exchange-rate:rate:read">
                <ExchangeRatesPage />
              </RequirePermission>
            }
          />
          <Route
            path="/talent/promotions"
            element={
              <RequirePermission permission="talent:promotion:read">
                <PromotionsPage />
              </RequirePermission>
            }
          />
          <Route
            path="/talent/employees"
            element={
              <RequirePermission permission="talent:employee:read">
                <EmployeesPage />
              </RequirePermission>
            }
          />
          <Route
            element={
              <RequirePermission permission="talent:announcement:read">
                <Outlet />
              </RequirePermission>
            }
          >
            <Route path="/talent/announcements" element={<AnnouncementsPage />} />
            <Route path="/talent/announcements/new" element={<AnnouncementEditorPage />} />
            <Route path="/talent/announcements/:id/edit" element={<AnnouncementEditorPage />} />
            <Route path="/talent/announcements/:id/preview" element={<AnnouncementPreviewPage />} />
          </Route>
        </Route>
        <Route path="*" element={<Navigate to="/home" replace />} />
      </Routes>
    </>
  );
}

function App() {
  // qiankun 子应用同样必须拉 /auth/me，否则权限为空、菜单/按钮无法过滤
  return (
    <AuthGuard>
      <AppRoutes />
    </AuthGuard>
  );
}

export default App;
