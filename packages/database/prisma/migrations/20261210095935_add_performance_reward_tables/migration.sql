-- CreateTable
CREATE TABLE "performance_rating" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "year" INTEGER NOT NULL,
    "quarter" INTEGER NOT NULL,
    "grade" TEXT NOT NULL,
    "comment" TEXT,
    "auto_generated" BOOLEAN NOT NULL DEFAULT false,
    "operator_id" INTEGER,
    "created_at" TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMP(0),

    CONSTRAINT "performance_rating_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reward_punishment" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "type" TEXT NOT NULL,
    "amount" INTEGER NOT NULL DEFAULT 0,
    "reason" TEXT NOT NULL,
    "approval_no" TEXT,
    "occurred_at" TIMESTAMP(0) NOT NULL,
    "remark" TEXT,
    "operator_id" INTEGER,
    "created_at" TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMP(0),

    CONSTRAINT "reward_punishment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "performance_rating_year_quarter_user_id_idx" ON "performance_rating"("year", "quarter", "user_id");

-- CreateIndex
CREATE INDEX "reward_punishment_user_id_occurred_at_idx" ON "reward_punishment"("user_id", "occurred_at");

-- CreateIndex
CREATE INDEX "reward_punishment_type_occurred_at_idx" ON "reward_punishment"("type", "occurred_at");

-- AddForeignKey
ALTER TABLE "performance_rating" ADD CONSTRAINT "performance_rating_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reward_punishment" ADD CONSTRAINT "reward_punishment_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
