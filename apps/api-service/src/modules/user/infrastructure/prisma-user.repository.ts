import { Inject, Injectable } from "@nestjs/common";
import { DATABASE_CLIENT } from "@owl/database/provider";
import type { PrismaClient } from "@owl/database";
import type {
  UserDepartmentBrief,
  UserGroupBrief,
  UserListItem,
  UserQuery,
  UserRepositoryPort,
} from "../domain/user.ports";

const USER_INCLUDE = {
  groups: {
    where: { deletedAt: null, group: { deletedAt: null } },
    include: { group: true },
  },
  department: {
    where: { deletedAt: null },
    select: { id: true, name: true, feishuDepartmentId: true, openDepartmentId: true, parentId: true },
  },
} as const;

/** 部门路径回溯上限，防止脏 parentId 环导致死循环 */
const MAX_DEPT_PATH_DEPTH = 50;

type DepartmentRow = {
  id: number;
  name: string;
  feishuDepartmentId: string;
  openDepartmentId: string | null;
  parentId: string | null;
};

type UserRow = {
  id: number;
  unionId: string;
  openId: string;
  name: string;
  nickname: string | null;
  employeeNo: string | null;
  avatar640: string | null;
  email: string | null;
  status: string;
  lastLoginAt: Date | null;
  createdAt: Date;
  departmentIds: unknown;
  department: DepartmentRow | null;
  groups: { group: { id: number; code: string; name: string } }[];
};

/** departmentIds 为飞书 open_department_id 字符串数组；非法 JSON 时退回空 */
function parseDepartmentIds(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((item): item is string => typeof item === "string" && item.length > 0);
}

@Injectable()
export class PrismaUserRepository implements UserRepositoryPort {
  constructor(@Inject(DATABASE_CLIENT) private readonly prisma: PrismaClient) {}

  private toItem(
    raw: UserRow,
    deptByOpenId: Map<string, DepartmentRow>,
    deptPathById: Map<string, string>
  ): UserListItem {
    const openIds = parseDepartmentIds(raw.departmentIds);
    const byOpen = new Map<string, DepartmentRow>();
    for (const openId of openIds) {
      const dept = deptByOpenId.get(openId);
      if (dept) byOpen.set(openId, dept);
    }
    // 兼容仅写入主部门 departmentId 的历史数据
    if (raw.department && !byOpen.has(raw.department.feishuDepartmentId)) {
      const openId = raw.department.openDepartmentId;
      if (openId && !byOpen.has(openId)) {
        byOpen.set(openId, raw.department);
      } else if (!openId) {
        byOpen.set(raw.department.feishuDepartmentId, raw.department);
      }
    }

    const departments: UserDepartmentBrief[] = [];
    const seen = new Set<number>();
    for (const openId of openIds) {
      const dept = byOpen.get(openId);
      if (!dept || seen.has(dept.id)) continue;
      seen.add(dept.id);
      departments.push({
        id: dept.id,
        name: dept.name,
        path: deptPathById.get(dept.feishuDepartmentId) ?? dept.name,
      });
    }
    // departmentIds 为空时回退主部门
    if (departments.length === 0 && raw.department && !seen.has(raw.department.id)) {
      departments.push({
        id: raw.department.id,
        name: raw.department.name,
        path: deptPathById.get(raw.department.feishuDepartmentId) ?? raw.department.name,
      });
    }

    return {
      id: raw.id,
      unionId: raw.unionId,
      openId: raw.openId,
      name: raw.name,
      nickname: raw.nickname,
      employeeNo: raw.employeeNo,
      avatarUrl: raw.avatar640,
      email: raw.email,
      status: raw.status,
      departments,
      lastLoginAt: raw.lastLoginAt,
      createdAt: raw.createdAt,
      groups: raw.groups.map((item) => item.group),
    };
  }

  private async loadDeptIndex(): Promise<{
    byOpenId: Map<string, DepartmentRow>;
    pathById: Map<string, string>;
  }> {
    const depts = await this.prisma.department.findMany({
      where: { deletedAt: null },
      select: { id: true, feishuDepartmentId: true, openDepartmentId: true, name: true, parentId: true },
    });
    const byId = new Map<string, DepartmentRow>();
    const byOpenId = new Map<string, DepartmentRow>();
    for (const d of depts) {
      byId.set(d.feishuDepartmentId, d);
      if (d.openDepartmentId) byOpenId.set(d.openDepartmentId, d);
    }

    const pathCache = new Map<string, string>();
    const buildPath = (feishuId: string): string => {
      const cached = pathCache.get(feishuId);
      if (cached !== undefined) return cached;
      const parts: string[] = [];
      let current = byId.get(feishuId);
      let guard = 0;
      while (current && guard < MAX_DEPT_PATH_DEPTH) {
        parts.unshift(current.name);
        current = current.parentId ? byId.get(current.parentId) : undefined;
        guard += 1;
      }
      const path = parts.length > 0 ? parts.join("/") : feishuId;
      pathCache.set(feishuId, path);
      return path;
    };

    for (const id of byId.keys()) {
      buildPath(id);
    }
    return { byOpenId, pathById: pathCache };
  }

  async list(query: UserQuery): Promise<{ items: UserListItem[]; total: number }> {
    const where = {
      deletedAt: null,
      ...(query.keyword
        ? {
            OR: [
              { name: { contains: query.keyword, mode: "insensitive" as const } },
              { nickname: { contains: query.keyword, mode: "insensitive" as const } },
              { enName: { contains: query.keyword, mode: "insensitive" as const } },
              { employeeNo: { contains: query.keyword, mode: "insensitive" as const } },
              { email: { contains: query.keyword, mode: "insensitive" as const } },
            ],
          }
        : {}),
    };
    const [rows, total, deptIndex] = await Promise.all([
      this.prisma.user.findMany({
        where,
        include: USER_INCLUDE,
        orderBy: { createdAt: "desc" },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.user.count({ where }),
      this.loadDeptIndex(),
    ]);
    return {
      items: rows.map((row) => this.toItem(row, deptIndex.byOpenId, deptIndex.pathById)),
      total,
    };
  }

  async findById(id: number): Promise<UserListItem | null> {
    const [user, deptIndex] = await Promise.all([
      this.prisma.user.findUnique({ where: { id, deletedAt: null }, include: USER_INCLUDE }),
      this.loadDeptIndex(),
    ]);
    return user ? this.toItem(user, deptIndex.byOpenId, deptIndex.pathById) : null;
  }

  async updateStatus(userId: number, status: string): Promise<void> {
    await this.prisma.user.update({ where: { id: userId, deletedAt: null }, data: { status } });
  }

  async listGroups(): Promise<UserGroupBrief[]> {
    const rows = await this.prisma.userGroup.findMany({
      where: { deletedAt: null },
      orderBy: [{ isSystem: "desc" }, { createdAt: "asc" }],
    });
    return rows.map((row) => ({ id: row.id, code: row.code, name: row.name }));
  }
}
