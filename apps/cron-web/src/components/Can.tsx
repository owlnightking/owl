import { hasPermission } from "@owl/permission";
import type { ReactNode } from "react";
import { useAuthStore } from "../store/auth";

interface Props {
  permission: string;
  children: ReactNode;
  fallback?: ReactNode;
}

/** 按钮级权限：无权限则隐藏 */
export function Can({ permission, children, fallback = null }: Props) {
  const permissions = useAuthStore((s) => s.user?.permissions);

  if (!hasPermission(permissions, permission)) {
    return <>{fallback}</>;
  }

  return <>{children}</>;
}
