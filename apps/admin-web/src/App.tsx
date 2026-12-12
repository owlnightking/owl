import type { ReactNode } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { UsageTracker } from "@owl/usage-tracker";
import { AuthGuard } from "./components/AuthGuard";
import { RequirePermission } from "./components/RequirePermission";
import { Layout, ADMIN_SIDER_ITEMS, MID_SIDER_ITEMS, type SiderItem } from "./components/Layout";
import { ShellProvider, useShell } from "./components/ShellContext";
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
import { TransfersPage } from "./pages/TransfersPage";
import { RecruitRequirementsPage } from "./pages/RecruitRequirementsPage";
import { CandidatesPage } from "./pages/CandidatesPage";
import { AttendancePage } from "./pages/AttendancePage";
import { PerformancePage } from "./pages/PerformancePage";
import { FinanceAccountsPage } from "./pages/FinanceAccountsPage";
import { FinanceVouchersPage } from "./pages/FinanceVouchersPage";
import { FinanceTemplatesPage } from "./pages/FinanceTemplatesPage";
import { FinanceLedgerPage } from "./pages/FinanceLedgerPage";
import { FinanceReportsPage } from "./pages/FinanceReportsPage";
import { FinanceOpeningPage } from "./pages/FinanceOpeningPage";
import { FinanceCashierPage } from "./pages/FinanceCashierPage";
import { FinanceExpensePage } from "./pages/FinanceExpensePage";
import { AnnouncementsPage } from "./pages/AnnouncementsPage";
import { AnnouncementEditorPage } from "./pages/AnnouncementEditorPage";
import { AnnouncementPreviewPage } from "./pages/AnnouncementPreviewPage";

interface GuardedRouteDef {
  path: string;
  permission: string;
  element: ReactNode;
}

/** 业务中台（basename=/mid）：文档 / 认可 / 人才 */
const MID_ROUTE_DEFS: GuardedRouteDef[] = [
  { path: "/md-docs", permission: "md-doc:md-doc:read", element: <MdDocsPage /> },
  { path: "/md-docs/new", permission: "md-doc:md-doc:read", element: <MdDocEditorPage /> },
  { path: "/md-docs/:id/edit", permission: "md-doc:md-doc:read", element: <MdDocEditorPage /> },
  { path: "/md-docs/:id/preview", permission: "md-doc:md-doc:read", element: <MdDocPreviewPage /> },
  { path: "/recognition/badges", permission: "recognition:badge:read", element: <BadgesPage /> },
  { path: "/recognition/list", permission: "recognition:recognition:read", element: <RecognitionsPage /> },
  { path: "/recognition/exchange", permission: "recognition:exchange:read", element: <ExchangeOrdersPage /> },
  { path: "/recognition/products", permission: "recognition:product:read", element: <ProductsPage /> },
  { path: "/talent/promotions", permission: "talent:promotion:read", element: <PromotionsPage /> },
  { path: "/talent/employees", permission: "talent:employee:read", element: <EmployeesPage /> },
  { path: "/talent/recruit-requirements", permission: "talent:recruit:read", element: <RecruitRequirementsPage /> },
  { path: "/talent/candidates", permission: "talent:candidate:read", element: <CandidatesPage /> },
  { path: "/talent/attendance", permission: "talent:attendance:read", element: <AttendancePage /> },
  { path: "/talent/performance", permission: "talent:performance:read", element: <PerformancePage /> },
  { path: "/talent/transfers", permission: "talent:transfer:read", element: <TransfersPage /> },
  { path: "/talent/announcements", permission: "talent:announcement:read", element: <AnnouncementsPage /> },
  {
    path: "/talent/announcements/new",
    permission: "talent:announcement:read",
    element: <AnnouncementEditorPage />,
  },
  {
    path: "/talent/announcements/:id/edit",
    permission: "talent:announcement:read",
    element: <AnnouncementEditorPage />,
  },
  {
    path: "/talent/announcements/:id/preview",
    permission: "talent:announcement:read",
    element: <AnnouncementPreviewPage />,
  },
];

/** 管理后台（basename=/admin）：概览 / 样板 / 系统 / 日志 */
const ADMIN_ROUTE_DEFS: GuardedRouteDef[] = [
  { path: "/finance/vouchers", permission: "finance:voucher:read", element: <FinanceVouchersPage /> },
  { path: "/finance/accounts", permission: "finance:account:read", element: <FinanceAccountsPage /> },
  { path: "/finance/voucher-templates", permission: "finance:template:read", element: <FinanceTemplatesPage /> },
  { path: "/finance/cashier", permission: "finance:cashier:read", element: <FinanceCashierPage /> },
  { path: "/finance/expense", permission: "finance:expense:read", element: <FinanceExpensePage /> },
  { path: "/finance/ledger", permission: "finance:ledger:read", element: <FinanceLedgerPage /> },
  { path: "/finance/reports", permission: "finance:report:read", element: <FinanceReportsPage /> },
  { path: "/finance/opening", permission: "finance:opening:read", element: <FinanceOpeningPage /> },
  { path: "/users", permission: "system:user:read", element: <UsersPage /> },
  { path: "/permissions", permission: "system:permission:read", element: <PermissionsPage /> },
  { path: "/audit-logs", permission: "system:audit:read", element: <AuditLogsPage /> },
  { path: "/system-logs", permission: "system:log:read", element: <SystemLogsPage /> },
  { path: "/field-config", permission: "system:field:read", element: <FieldConfigPage /> },
  { path: "/system/exchange-rates", permission: "exchange-rate:rate:read", element: <ExchangeRatesPage /> },
];

function renderGuardedRoutes(defs: GuardedRouteDef[]) {
  return defs.map((def) => (
    <Route
      key={def.path}
      path={def.path}
      element={<RequirePermission permission={def.permission}>{def.element}</RequirePermission>}
    />
  ));
}

function AppRoutes() {
  const { shell, homePath } = useShell();
  const isMid = shell === "mid";
  const siderItems: SiderItem[] = isMid ? MID_SIDER_ITEMS : ADMIN_SIDER_ITEMS;

  return (
    <>
      <UsageTracker app="admin-web" routes={USAGE_ROUTES} />
      <Routes>
        <Route path="/mock-login" element={<MockLoginPage />} />
        <Route element={<Layout siderItems={siderItems} fallbackSelectedKey={homePath} />}>
          <Route path="/" element={<Navigate to={homePath} replace />} />
          {isMid ? (
            renderGuardedRoutes(MID_ROUTE_DEFS)
          ) : (
            <>
              <Route path="/home" element={<HomePage />} />
              <Route path="/sample-list" element={<SampleListPage />} />
              {renderGuardedRoutes(ADMIN_ROUTE_DEFS)}
            </>
          )}
        </Route>
        <Route path="*" element={<Navigate to={homePath} replace />} />
      </Routes>
    </>
  );
}

function App({ shell }: { shell: "admin" | "mid" }) {
  // qiankun 子应用同样必须拉 /auth/me，否则权限为空、菜单/按钮无法过滤
  return (
    <ShellProvider shell={shell}>
      <AuthGuard>
        <AppRoutes />
      </AuthGuard>
    </ShellProvider>
  );
}

export default App;
