import { Navigate, Route, Routes } from "react-router-dom";
import { UsageTracker } from "@owl/usage-tracker";
import { qiankunWindow } from "vite-plugin-qiankun/dist/helper";
import { AuthGuard } from "./components/AuthGuard";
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

function AppRoutes() {
  return (
    <>
      <UsageTracker app="admin-web" routes={USAGE_ROUTES} />
      <Routes>
        <Route path="/mock-login" element={<MockLoginPage />} />
        <Route path="/" element={<Navigate to="/home" replace />} />
        <Route element={<Layout siderItems={ADMIN_SIDER_ITEMS} />}>
          <Route path="/home" element={<HomePage />} />
          <Route path="/users" element={<UsersPage />} />
          <Route path="/permissions" element={<PermissionsPage />} />
          <Route path="/audit-logs" element={<AuditLogsPage />} />
          <Route path="/system-logs" element={<SystemLogsPage />} />
          <Route path="/field-config" element={<FieldConfigPage />} />
          <Route path="/recognition/badges" element={<BadgesPage />} />
          <Route path="/recognition/list" element={<RecognitionsPage />} />
          <Route path="/recognition/exchange" element={<ExchangeOrdersPage />} />
          <Route path="/recognition/products" element={<ProductsPage />} />
          <Route path="/md-docs" element={<MdDocsPage />} />
          <Route path="/md-docs/new" element={<MdDocEditorPage />} />
          <Route path="/md-docs/:id/edit" element={<MdDocEditorPage />} />
          <Route path="/md-docs/:id/preview" element={<MdDocPreviewPage />} />
          <Route path="/sample-list" element={<SampleListPage />} />
          <Route path="/system/exchange-rates" element={<ExchangeRatesPage />} />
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
