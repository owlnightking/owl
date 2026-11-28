import { describe, expect, it, vi } from "vitest";
import { RoleService } from "./role.service";
import { SUPER_PERMISSION_CODE } from "@owl/permission";
import type { RoleRepositoryPort, RoleItem } from "../domain/role.ports";

const SUPER_PERMISSION_DB_ID = 999;
const SAMPLE_PERMISSION_DB_ID = 5;
const ROLE_ID_SUPER = 1;
const ROLE_ID_OPS = 2;

function makeRole(overrides: Partial<RoleItem> & Pick<RoleItem, "id" | "code" | "name">): RoleItem {
  return {
    description: null,
    isSystem: false,
    createdAt: new Date(),
    permissions: [],
    groups: [],
    ...overrides,
  };
}

function createService(overrides: Partial<RoleRepositoryPort> = {}) {
  const repo: RoleRepositoryPort = {
    list: vi.fn(),
    listOptions: vi.fn(),
    findById: vi.fn(),
    findByCode: vi.fn(),
    findPermissionIdByCode: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    listGroups: vi.fn(),
    setGroups: vi.fn(),
    ...overrides,
  };
  return { service: new RoleService(repo), repo };
}

describe("RoleService system:super 保护", () => {
  it("更新 super_admin 时自动补上 system:super", async () => {
    const { service, repo } = createService({
      findById: vi.fn(async () =>
        makeRole({ id: ROLE_ID_SUPER, code: "super_admin", name: "系统超级管理员", isSystem: true })
      ),
      findPermissionIdByCode: vi.fn(async (code: string) =>
        code === SUPER_PERMISSION_CODE ? SUPER_PERMISSION_DB_ID : null
      ),
      update: vi.fn(async () =>
        makeRole({ id: ROLE_ID_SUPER, code: "super_admin", name: "系统超级管理员", isSystem: true })
      ),
    });

    await service.update(ROLE_ID_SUPER, { permissionIds: [SAMPLE_PERMISSION_DB_ID] });

    expect(repo.update).toHaveBeenCalledWith(ROLE_ID_SUPER, {
      permissionIds: [SAMPLE_PERMISSION_DB_ID, SUPER_PERMISSION_DB_ID],
    });
  });

  it("普通角色更新不注入 system:super", async () => {
    const { service, repo } = createService({
      findById: vi.fn(async () => makeRole({ id: ROLE_ID_OPS, code: "ops", name: "运维" })),
      findPermissionIdByCode: vi.fn(async () => SUPER_PERMISSION_DB_ID),
      update: vi.fn(async () => makeRole({ id: ROLE_ID_OPS, code: "ops", name: "运维" })),
    });

    await service.update(ROLE_ID_OPS, { permissionIds: [SAMPLE_PERMISSION_DB_ID] });

    expect(repo.findPermissionIdByCode).not.toHaveBeenCalled();
    expect(repo.update).toHaveBeenCalledWith(ROLE_ID_OPS, { permissionIds: [SAMPLE_PERMISSION_DB_ID] });
  });

  it("system:super 已在列表中时不重复追加", async () => {
    const { service, repo } = createService({
      findById: vi.fn(async () =>
        makeRole({ id: ROLE_ID_SUPER, code: "super_admin", name: "系统超级管理员", isSystem: true })
      ),
      findPermissionIdByCode: vi.fn(async () => SUPER_PERMISSION_DB_ID),
      update: vi.fn(async () =>
        makeRole({ id: ROLE_ID_SUPER, code: "super_admin", name: "系统超级管理员", isSystem: true })
      ),
    });

    await service.update(ROLE_ID_SUPER, {
      permissionIds: [SUPER_PERMISSION_DB_ID, SAMPLE_PERMISSION_DB_ID],
    });

    expect(repo.update).toHaveBeenCalledWith(ROLE_ID_SUPER, {
      permissionIds: [SUPER_PERMISSION_DB_ID, SAMPLE_PERMISSION_DB_ID],
    });
  });
});
