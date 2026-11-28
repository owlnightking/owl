-- 行政公告：人才中心公告管理；发布后写入站内信并支持飞书全员广播
CREATE TABLE "announcement" (
    "id" SERIAL NOT NULL,
    "title" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "excerpt" TEXT,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "published_at" TIMESTAMP(0),
    "created_by" INTEGER NOT NULL,
    "created_at" TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(0) NOT NULL,
    "deleted_at" TIMESTAMP(0),

    CONSTRAINT "announcement_pkey" PRIMARY KEY ("id")
);

-- 通知关联公告（便于移动端打开全文）
ALTER TABLE "notification" ADD COLUMN "announcement_id" INTEGER;

CREATE INDEX "announcement_status_published_at_idx" ON "announcement"("status", "published_at");
CREATE INDEX "notification_announcement_id_idx" ON "notification"("announcement_id");

ALTER TABLE "announcement"
  ADD CONSTRAINT "announcement_created_by_fkey"
  FOREIGN KEY ("created_by") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "notification"
  ADD CONSTRAINT "notification_announcement_id_fkey"
  FOREIGN KEY ("announcement_id") REFERENCES "announcement"("id") ON DELETE SET NULL ON UPDATE CASCADE;
