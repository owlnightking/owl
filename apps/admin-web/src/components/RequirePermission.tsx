import { Navigate, useLocation } from "react-router-dom";
import { hasPermission } from "@owl/permission";
import type { ReactNode } from "react";
import { useAuthStore } from "../store/auth";
import { useShell } from "./ShellContext";

interface Props {
  /** 页面权限码；省略则始终放行（首页等） */
  permission?: string;
  children: ReactNode;
}

/** 路由守卫：无权限时不渲染页面，跳回当前壳首页（ADR 012 第二层） */
export function RequirePermission({ permission, children }: Props) {
  const permissions = useAuthStore((s) => s.user?.permissions);
  const location = useLocation();
  const { homePath } = useShell();

  if (permission && !hasPermission(permissions, permission)) {
    return <Navigate to={homePath} replace state={{ from: location.pathname }} />;
  }

  return <>{children}</>;
}
