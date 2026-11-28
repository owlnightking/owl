import { Module } from "@nestjs/common";
import { AnnouncementController } from "./presentation/announcement.controller";
import { AnnouncementService } from "./application/announcement.service";
import { PrismaAnnouncementRepository } from "./infrastructure/prisma-announcement.repository";
import { PrismaAnnouncementUserDirectory } from "./infrastructure/prisma-user-directory";
import { FeishuNotifyClient } from "./infrastructure/feishu-notify.client";
import { ANNOUNCEMENT_REPOSITORY, ANNOUNCEMENT_SERVICE } from "./domain/announcement.ports";
import { ANNOUNCEMENT_USER_DIRECTORY } from "./domain/user-directory.ports";
import { FEISHU_NOTIFY } from "./domain/feishu-notify.ports";
import { AuthModule } from "../auth/auth.module";
import { NotificationModule } from "../notification/notification.module";

@Module({
  imports: [AuthModule, NotificationModule],
  controllers: [AnnouncementController],
  providers: [
    { provide: ANNOUNCEMENT_REPOSITORY, useClass: PrismaAnnouncementRepository },
    { provide: ANNOUNCEMENT_USER_DIRECTORY, useClass: PrismaAnnouncementUserDirectory },
    { provide: FEISHU_NOTIFY, useClass: FeishuNotifyClient },
    { provide: ANNOUNCEMENT_SERVICE, useClass: AnnouncementService },
  ],
  exports: [ANNOUNCEMENT_SERVICE],
})
export class AnnouncementModule {}
