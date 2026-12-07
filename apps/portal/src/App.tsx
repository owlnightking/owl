import { useEffect, useRef } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { AuthGuard } from "./components/AuthGuard";
import { RequireAppAccess } from "./components/RequireAppAccess";
import { Layout } from "./components/Layout";
import { HomePage } from "./pages/HomePage";
import { registerAllMicroApps } from "./micro-apps";

function MicroAppContainer() {
  const started = useRef(false);

  useEffect(() => {
    if (!started.current) {
      started.current = true;
      registerAllMicroApps();
    }
  }, []);

  return <div id="subapp-container" className="h-full" />;
}

function App() {
  return (
    <AuthGuard>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<HomePage />} />
          <Route
            path="/admin/*"
            element={
              <RequireAppAccess app="admin">
                <MicroAppContainer />
              </RequireAppAccess>
            }
          />
          <Route
            path="/mid/*"
            element={
              <RequireAppAccess app="mid">
                <MicroAppContainer />
              </RequireAppAccess>
            }
          />
          <Route
            path="/owl/*"
            element={
              <RequireAppAccess app="owl">
                <MicroAppContainer />
              </RequireAppAccess>
            }
          />
          <Route
            path="/cron/*"
            element={
              <RequireAppAccess app="cron">
                <MicroAppContainer />
              </RequireAppAccess>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </AuthGuard>
  );
}

export default App;
