/** admin-web 双壳：/admin=管理后台，/mid=业务中台（复用同一构建产物） */
export type AdminShell = "admin" | "mid";

export function resolveShell(routerBase?: string): AdminShell {
  return routerBase === "/mid" ? "mid" : "admin";
}

export function shellHomePath(shell: AdminShell): string {
  return shell === "mid" ? "/md-docs" : "/home";
}
