-- CreateTable
CREATE TABLE "expense_claim" (
    "id" SERIAL NOT NULL,
    "claim_no" TEXT NOT NULL,
    "user_id" INTEGER NOT NULL,
    "account_id" INTEGER NOT NULL,
    "amount" DECIMAL(18,2) NOT NULL,
    "summary" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "approval_no" TEXT,
    "invoice_nos" JSONB,
    "file_ids" JSONB,
    "loan_id" INTEGER,
    "loan_write_off" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "payment_order_id" INTEGER,
    "voucher_id" INTEGER,
    "import_source_id" TEXT,
    "occurred_at" TIMESTAMP(0) NOT NULL,
    "remark" TEXT,
    "operator_id" INTEGER,
    "created_at" TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMP(0),

    CONSTRAINT "expense_claim_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "loan" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "amount" DECIMAL(18,2) NOT NULL,
    "loan_date" TIMESTAMP(0) NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'outstanding',
    "write_off_amount" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "approval_no" TEXT,
    "remark" TEXT,
    "operator_id" INTEGER,
    "created_at" TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMP(0),

    CONSTRAINT "loan_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "expense_claim_claim_no_key" ON "expense_claim"("claim_no");

-- CreateIndex
CREATE INDEX "expense_claim_status_occurred_at_idx" ON "expense_claim"("status", "occurred_at");

-- CreateIndex
CREATE INDEX "loan_user_id_status_idx" ON "loan"("user_id", "status");
