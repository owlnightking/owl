import { Navigate, Route, Routes } from "react-router-dom";
import { UsageTracker } from "@owl/usage-tracker";
import { AuthGuard } from "./components/AuthGuard";
import { RequirePermission } from "./components/RequirePermission";
import { Layout, OWL_SIDER_ITEMS } from "./components/Layout";
import { WorkbenchPage } from "./pages/workbench/WorkbenchPage";
import { CidPage } from "./pages/cid/CidPage";
import { ProductLinesPage } from "./pages/ipd/ProductLinesPage";
import { ProductLineDetailPage } from "./pages/ipd/ProductLineDetailPage";
import { GtmPage } from "./pages/gtm/GtmPage";
import { IscPage } from "./pages/isc/IscPage";
import { VocPage } from "./pages/voc/VocPage";
import { USAGE_ROUTES } from "./usage/routes";

function AppRoutes() {
  return (
    <>
      <UsageTracker app="owl-web" routes={USAGE_ROUTES} />
      <Routes>
        <Route path="/" element={<Navigate to="/workbench" replace />} />
        <Route element={<Layout siderItems={OWL_SIDER_ITEMS} />}>
          <Route
            path="/workbench"
            element={
              <RequirePermission permission="owl:workbench:view">
                <WorkbenchPage />
              </RequirePermission>
            }
          />
          <Route
            path="/cid"
            element={
              <RequirePermission permission="ipd:product-line:read">
                <CidPage />
              </RequirePermission>
            }
          />
          <Route
            path="/ipd"
            element={
              <RequirePermission permission="ipd:product-line:read">
                <ProductLinesPage />
              </RequirePermission>
            }
          />
          <Route
            path="/ipd/product-lines/:id"
            element={
              <RequirePermission permission="ipd:product-line:read">
                <ProductLineDetailPage />
              </RequirePermission>
            }
          />
          <Route
            path="/gtm"
            element={
              <RequirePermission permission="gtm:campaign:read">
                <GtmPage />
              </RequirePermission>
            }
          />
          <Route
            path="/isc"
            element={
              <RequirePermission permission="isc:supplier:read">
                <IscPage />
              </RequirePermission>
            }
          />
          <Route
            path="/voc"
            element={
              <RequirePermission permission="voc:ticket:read">
                <VocPage />
              </RequirePermission>
            }
          />
        </Route>
        <Route path="*" element={<Navigate to="/workbench" replace />} />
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
