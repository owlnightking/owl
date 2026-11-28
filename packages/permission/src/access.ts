/**
 * 前端权限访问判断 —— 纯函数，供 portal / admin / owl / cron 复用。
 * 超管（system:super）与后端 PermissionGuard 语义一致：跳过一切校验。
 */
import { SUPER_PERMISSION_CODE, PERMISSION_REGISTRY, type PermissionDef } from "./routes";

export type PermissionList = readonly string[] | undefined;

export function isSuperAdmin(permissions: PermissionList): boolean {
  return permissions?.includes(SUPER_PERMISSION_CODE) ?? false;
}

/** 是否拥有单个权限码（含超管） */
export function hasPermission(permissions: PermissionList, code: string): boolean {
  if (!permissions) return false;
  if (isSuperAdmin(permissions)) return true;
  return permissions.includes(code);
}

/** 是否拥有任一权限码（含超管） */
export function hasAnyPermission(permissions: PermissionList, codes: readonly string[]): boolean {
  if (!permissions) return false;
  if (isSuperAdmin(permissions)) return true;
  return codes.some((code) => permissions.includes(code));
}

/** 某应用在注册表中的全部权限码 */
export function getAppPermissionCodes(app: string): string[] {
  return PERMISSION_REGISTRY.filter((item) => item.app === app).map((item) => item.code);
}

/** 是否可进入某应用（拥有该应用任一页面/按钮权限，或超管） */
export function hasAppAccess(permissions: PermissionList, app: string): boolean {
  if (!permissions) return false;
  if (isSuperAdmin(permissions)) return true;
  const appCodes = new Set(getAppPermissionCodes(app));
  return permissions.some((code) => appCodes.has(code));
}

export interface PermissionMenuNode {
  permission?: string;
  children?: PermissionMenuNode[];
}

/**
 * 按权限过滤侧栏/菜单树：
 * - 无 permission 字段的节点（首页等）始终保留
 * - 有 permission 的叶子：无权限则隐藏
 * - 父节点：过滤后无子节点则整组隐藏
 * - permissions 未加载（undefined）时隐藏全部受控节点，避免闪现无权菜单
 */
export function filterMenuByPermission<T extends PermissionMenuNode>(
  items: readonly T[],
  permissions: PermissionList
): T[] {
  if (isSuperAdmin(permissions)) {
    return items.map((item) => ({ ...item }));
  }
  const owned = new Set(permissions ?? []);
  return items
    .map((item) => {
      if (item.children) {
        const children = filterMenuByPermission(item.children, permissions);
        if (children.length === 0) return null;
        return { ...item, children };
      }
      if (item.permission && !owned.has(item.permission)) return null;
      return item;
    })
    .filter((item): item is T => item != null);
}

/** 按路径取页面权限码（注册表 type=page 且 path 匹配） */
export function getPagePermissionCode(app: string, path: string): string | undefined {
  const page = PERMISSION_REGISTRY.find(
    (item: PermissionDef) => item.app === app && item.type === "page" && item.path === path
  );
  return page?.code;
}
