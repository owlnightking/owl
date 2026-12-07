import { hasAppAccess } from "@owl/permission";
import { Navigate, useLocation } from "react-router-dom";
import type { ReactNode } from "react";
import { useAuthStore } from "../store/auth";

interface Props {
  app: "admin" | "owl" | "cron" | "mid";
  children: ReactNode;
}

/** 业务模块入口守卫：无该应用任一权限时回到门户首页，不挂载子应用 */
export function RequireAppAccess({ app, children }: Props) {
  const permissions = useAuthStore((s) => s.user?.permissions);
  const location = useLocation();

  if (!hasAppAccess(permissions, app)) {
    return <Navigate to="/" replace state={{ from: location.pathname }} />;
  }

  return <>{children}</>;
}
