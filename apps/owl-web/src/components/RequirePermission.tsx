import { Navigate, useLocation } from "react-router-dom";
import { hasPermission } from "@owl/permission";
import type { ReactNode } from "react";
import { useAuthStore } from "../store/auth";

interface Props {
  permission?: string;
  children: ReactNode;
}

/** 路由守卫：无权限时不渲染页面，跳回工作台 */
export function RequirePermission({ permission, children }: Props) {
  const permissions = useAuthStore((s) => s.user?.permissions);
  const location = useLocation();

  if (permission && !hasPermission(permissions, permission)) {
    return <Navigate to="/workbench" replace state={{ from: location.pathname }} />;
  }

  return <>{children}</>;
}
