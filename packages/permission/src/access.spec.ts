import { describe, expect, it } from "vitest";
import { filterMenuByPermission, hasAppAccess, hasPermission, isSuperAdmin } from "./access";
import { SUPER_PERMISSION_CODE } from "./routes";

describe("hasPermission", () => {
  it("未加载权限时拒绝", () => {
    expect(hasPermission(undefined, "system:user:read")).toBe(false);
  });

  it("拥有精确码时放行", () => {
    expect(hasPermission(["system:user:read"], "system:user:read")).toBe(true);
    expect(hasPermission(["system:user:read"], "system:user:write")).toBe(false);
  });

  it("超管跳过校验", () => {
    expect(hasPermission([SUPER_PERMISSION_CODE], "anything:code")).toBe(true);
    expect(isSuperAdmin([SUPER_PERMISSION_CODE])).toBe(true);
  });
});

describe("hasAppAccess", () => {
  it("拥有应用内任一权限即可进入", () => {
    expect(hasAppAccess(["owl:workbench:view"], "owl")).toBe(true);
    expect(hasAppAccess(["owl:workbench:view"], "admin")).toBe(false);
    expect(hasAppAccess(["system:user:read"], "admin")).toBe(true);
    expect(hasAppAccess(["md-doc:md-doc:read"], "mid")).toBe(true);
    expect(hasAppAccess(["md-doc:md-doc:read"], "admin")).toBe(false);
    expect(hasAppAccess(["talent:employee:read"], "mid")).toBe(true);
    expect(hasAppAccess(["admin:home:view"], "home")).toBe(true);
    expect(hasAppAccess(["admin:home:view"], "admin")).toBe(false);
  });

  it("超管可进入全部应用", () => {
    expect(hasAppAccess([SUPER_PERMISSION_CODE], "cron")).toBe(true);
    expect(hasAppAccess([SUPER_PERMISSION_CODE], "mid")).toBe(true);
    expect(hasAppAccess([SUPER_PERMISSION_CODE], "home")).toBe(true);
  });

  it("空权限不可进入", () => {
    expect(hasAppAccess([], "owl")).toBe(false);
    expect(hasAppAccess(undefined, "owl")).toBe(false);
    expect(hasAppAccess([], "mid")).toBe(false);
  });
});

describe("filterMenuByPermission", () => {
  const menu = [
    { key: "/home", label: "首页" },
    {
      key: "system",
      label: "系统管理",
      children: [
        { key: "/users", label: "用户管理", permission: "system:user:read" },
        { key: "/permissions", label: "权限配置", permission: "system:permission:read" },
      ],
    },
    {
      key: "owl",
      label: "业务前台",
      children: [{ key: "/workbench", label: "工作台", permission: "owl:workbench:view" }],
    },
  ];

  it("未加载权限时隐藏受控节点，保留无 permission 的首页", () => {
    const result = filterMenuByPermission(menu, undefined);
    expect(result.map((item) => item.key)).toEqual(["/home"]);
  });

  it("仅有系统权限时隐藏整组业务前台", () => {
    const result = filterMenuByPermission(menu, ["system:user:read"]);
    expect(result.map((item) => item.key)).toEqual(["/home", "system"]);
    expect(result[1].children?.map((item) => item.key)).toEqual(["/users"]);
  });

  it("超管保留全部节点", () => {
    const result = filterMenuByPermission(menu, [SUPER_PERMISSION_CODE]);
    expect(result).toHaveLength(menu.length);
    expect(result[2].children).toHaveLength(1);
  });
});
