-- AlterTable
ALTER TABLE "user" ADD COLUMN     "exp" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "grade" TEXT NOT NULL DEFAULT 'G1',
ADD COLUMN     "promotion_fail_count" INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "promotion_application" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "from_grade" TEXT NOT NULL,
    "to_grade" TEXT NOT NULL,
    "track" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'applied',
    "defense_material_url" TEXT,
    "defense_teacher_id" INTEGER,
    "defense_teacher_name" TEXT,
    "defense_comment" TEXT,
    "defended_at" TIMESTAMP(0),
    "approver_id" INTEGER,
    "approved_at" TIMESTAMP(0),
    "created_at" TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMP(0),

    CONSTRAINT "promotion_application_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "employee_exp_grant" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "year" INTEGER NOT NULL,
    "grade" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "operator_id" INTEGER NOT NULL,
    "created_at" TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMP(0),

    CONSTRAINT "employee_exp_grant_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "promotion_application_user_id_status_idx" ON "promotion_application"("user_id", "status");

-- CreateIndex
CREATE INDEX "promotion_application_status_created_at_idx" ON "promotion_application"("status", "created_at");

-- CreateIndex
CREATE INDEX "employee_exp_grant_year_idx" ON "employee_exp_grant"("year");

-- CreateIndex
CREATE UNIQUE INDEX "employee_exp_grant_user_id_year_key" ON "employee_exp_grant"("user_id", "year");

-- AddForeignKey
ALTER TABLE "promotion_application" ADD CONSTRAINT "promotion_application_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employee_exp_grant" ADD CONSTRAINT "employee_exp_grant_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

