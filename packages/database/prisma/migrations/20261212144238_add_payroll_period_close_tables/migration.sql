-- CreateTable
CREATE TABLE "payroll_push" (
    "id" SERIAL NOT NULL,
    "period" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "voucher_ids" JSONB,
    "operator_id" INTEGER,
    "created_at" TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMP(0),

    CONSTRAINT "payroll_push_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "period_close" (
    "id" SERIAL NOT NULL,
    "period" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'open',
    "closed_by" INTEGER,
    "closed_at" TIMESTAMP(0),
    "created_at" TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMP(0),

    CONSTRAINT "period_close_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "payroll_push_period_key" ON "payroll_push"("period");

-- CreateIndex
CREATE UNIQUE INDEX "period_close_period_key" ON "period_close"("period");
