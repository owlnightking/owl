import { ConflictException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import { ApiErrorCode } from "@owl/shared";
import { SUPER_PERMISSION_CODE } from "@owl/permission";
import {
  ROLE_REPOSITORY,
  type RoleCreateInput,
  type RoleGroupItem,
  type RoleItem,
  type RoleOption,
  type RoleQuery,
  type RoleRepositoryPort,
  type RoleUpdateInput,
  type RoleServicePort,
} from "../domain/role.ports";

/** 系统内置角色：不可删除（当前仅「系统超级管理员」） */
const SYSTEM_ROLE_CODES = new Set(["super_admin"]);

@Injectable()
export class RoleService implements RoleServicePort {
  constructor(@Inject(ROLE_REPOSITORY) private readonly roles: RoleRepositoryPort) {}

  private async getRoleOrThrow(id: number): Promise<RoleItem> {
    const role = await this.roles.findById(id);
    if (!role) {
      throw new NotFoundException({ code: ApiErrorCode.NOT_FOUND, message: `角色不存在: ${id}` });
    }
    return role;
  }

  /**
   * 超管角色保存权限时必须始终带上 system:super。
   * 该码不在权限树中展示，若按树勾选整表重写会被清掉，导致超管失去 bypass。
   */
  private async ensureSuperPermission(roleCode: string, permissionIds: number[]): Promise<number[]> {
    if (roleCode !== "super_admin") {
      return permissionIds;
    }
    const superPerm = await this.roles.findPermissionIdByCode(SUPER_PERMISSION_CODE);
    if (superPerm == null) {
      return permissionIds;
    }
    return permissionIds.includes(superPerm) ? permissionIds : [...permissionIds, superPerm];
  }

  async list(query: RoleQuery): Promise<{ items: RoleItem[]; total: number }> {
    return this.roles.list(query);
  }

  async listOptions(): Promise<RoleOption[]> {
    return this.roles.listOptions();
  }

  async create(input: RoleCreateInput): Promise<RoleItem> {
    const exists = await this.roles.findByCode(input.code);
    if (exists) {
      throw new ConflictException({ code: ApiErrorCode.CONFLICT, message: `角色编码已存在: ${input.code}` });
    }
    const permissionIds = await this.ensureSuperPermission(input.code, input.permissionIds);
    return this.roles.create({ ...input, permissionIds });
  }

  async update(id: number, input: RoleUpdateInput): Promise<RoleItem> {
    const role = await this.getRoleOrThrow(id);
    // 系统角色允许调整权限（权限树按需变化），但不允许改名或删除
    if (role.isSystem && (input.name || input.description)) {
      throw new ConflictException({ code: ApiErrorCode.FORBIDDEN, message: `系统角色不可修改名称: ${role.code}` });
    }
    const nextInput: RoleUpdateInput = { ...input };
    if (input.permissionIds) {
      nextInput.permissionIds = await this.ensureSuperPermission(role.code, input.permissionIds);
    }
    const updated = await this.roles.update(id, nextInput);
    if (!updated) {
      throw new NotFoundException({ code: ApiErrorCode.NOT_FOUND, message: `角色不存在: ${id}` });
    }
    return updated;
  }

  async delete(id: number): Promise<void> {
    const role = await this.getRoleOrThrow(id);
    if (SYSTEM_ROLE_CODES.has(role.code) || role.isSystem) {
      throw new ConflictException({ code: ApiErrorCode.FORBIDDEN, message: `系统角色不可删除: ${role.code}` });
    }
    // 其他角色：仍被用户组绑定时不可删
    if (role.groups.length > 0) {
      throw new ConflictException({
        code: ApiErrorCode.CONFLICT,
        message: `角色仍被用户组绑定（${role.groups.map((g) => g.name).join("、")}），请先解绑后再删除`,
      });
    }
    await this.roles.delete(id);
  }

  async getGroups(id: number): Promise<RoleGroupItem[]> {
    await this.getRoleOrThrow(id);
    return this.roles.listGroups(id);
  }

  async setGroups(id: number, groupIds: number[]): Promise<RoleGroupItem[]> {
    await this.getRoleOrThrow(id);
    return this.roles.setGroups(id, groupIds);
  }
}
