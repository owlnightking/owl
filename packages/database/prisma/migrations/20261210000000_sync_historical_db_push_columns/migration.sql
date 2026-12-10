-- 对齐历史 db push 造成的漂移：以下列/索引曾直接改在 dev 库、从未进入迁移历史；
-- 无此迁移则 shadow 回放态与 dev / schema.prisma 不一致，migrate dev 会判 drift 并要求 reset。
-- 全部使用 IF NOT EXISTS / IF EXISTS 守卫：dev 库已存在（跳过），仅 shadow 回放时生效。
-- 与之对应，user.avatar_url 是迁移历史遗留、dev 已删除的列，回放态需同步删除。

-- department：飞书同步扩展列
ALTER TABLE "department" ADD COLUMN IF NOT EXISTS "i18n_name" JSONB;
ALTER TABLE "department" ADD COLUMN IF NOT EXISTS "is_deleted" BOOLEAN DEFAULT false;
ALTER TABLE "department" ADD COLUMN IF NOT EXISTS "leader_user_id" TEXT;
ALTER TABLE "department" ADD COLUMN IF NOT EXISTS "leaders" JSONB;
ALTER TABLE "department" ADD COLUMN IF NOT EXISTS "member_count" INTEGER;
ALTER TABLE "department" ADD COLUMN IF NOT EXISTS "open_department_id" TEXT;
ALTER TABLE "department" ADD COLUMN IF NOT EXISTS "primary_member_count" INTEGER;
CREATE UNIQUE INDEX IF NOT EXISTS "department_open_department_id_key" ON "department"("open_department_id");

-- user：头像多尺寸、别称、部门 id 列表等本地列
ALTER TABLE "user" ADD COLUMN IF NOT EXISTS "avatar_72" TEXT;
ALTER TABLE "user" ADD COLUMN IF NOT EXISTS "avatar_240" TEXT;
ALTER TABLE "user" ADD COLUMN IF NOT EXISTS "avatar_640" TEXT;
ALTER TABLE "user" ADD COLUMN IF NOT EXISTS "avatar_origin" TEXT;
ALTER TABLE "user" ADD COLUMN IF NOT EXISTS "department_ids" JSONB;
ALTER TABLE "user" ADD COLUMN IF NOT EXISTS "description" TEXT;
ALTER TABLE "user" ADD COLUMN IF NOT EXISTS "en_name" TEXT;
ALTER TABLE "user" ADD COLUMN IF NOT EXISTS "mobile_visible" BOOLEAN;
ALTER TABLE "user" ADD COLUMN IF NOT EXISTS "nickname" TEXT;

-- 迁移历史遗留列，dev 库已不存在
ALTER TABLE "user" DROP COLUMN IF EXISTS "avatar_url";
