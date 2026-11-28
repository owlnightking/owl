import { Inject, Injectable } from "@nestjs/common";
import { DATABASE_CLIENT } from "@owl/database/provider";
import type { PrismaClient } from "@owl/database";
import type { AnnouncementUserDirectoryPort, AnnouncementUserRef } from "../domain/user-directory.ports";

@Injectable()
export class PrismaAnnouncementUserDirectory implements AnnouncementUserDirectoryPort {
  constructor(@Inject(DATABASE_CLIENT) private readonly prisma: PrismaClient) {}

  async listActive(): Promise<AnnouncementUserRef[]> {
    const rows = await this.prisma.user.findMany({
      where: { deletedAt: null, status: "active", unionId: { not: "" } },
      select: { id: true, unionId: true },
      orderBy: { id: "asc" },
    });
    return rows.map((row) => ({ id: row.id, unionId: row.unionId }));
  }
}
