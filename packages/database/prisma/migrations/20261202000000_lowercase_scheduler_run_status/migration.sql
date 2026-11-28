-- 执行状态统一为小写：PENDING/RUNNING/SUCCESS/FAILED → pending/running/success/failed
ALTER TABLE "scheduler_run" ALTER COLUMN "status" SET DEFAULT 'pending';

UPDATE "scheduler_run" SET "status" = lower("status");
