-- CreateTable
CREATE TABLE "usage_event" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER,
    "app" TEXT NOT NULL,
    "module" TEXT NOT NULL,
    "page" TEXT NOT NULL,
    "event_type" TEXT NOT NULL,
    "action" TEXT,
    "duration_ms" INTEGER,
    "created_at" TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMP(0),

    CONSTRAINT "usage_event_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "usage_event_app_created_at_idx" ON "usage_event"("app", "created_at");

-- CreateIndex
CREATE INDEX "usage_event_module_page_created_at_idx" ON "usage_event"("module", "page", "created_at");

-- CreateIndex
CREATE INDEX "usage_event_event_type_created_at_idx" ON "usage_event"("event_type", "created_at");

-- AddForeignKey
ALTER TABLE "usage_event" ADD CONSTRAINT "usage_event_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;
