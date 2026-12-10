-- CreateTable
CREATE TABLE "employee_transfer" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "type" TEXT NOT NULL,
    "from_value" TEXT NOT NULL,
    "to_value" TEXT NOT NULL,
    "effective_at" TIMESTAMP(0) NOT NULL,
    "approval_no" TEXT,
    "remark" TEXT,
    "operator_id" INTEGER NOT NULL,
    "created_at" TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMP(0),

    CONSTRAINT "employee_transfer_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "employee_transfer_user_id_effective_at_idx" ON "employee_transfer"("user_id", "effective_at");

-- CreateIndex
CREATE INDEX "employee_transfer_type_effective_at_idx" ON "employee_transfer"("type", "effective_at");

-- AddForeignKey
ALTER TABLE "employee_transfer" ADD CONSTRAINT "employee_transfer_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
