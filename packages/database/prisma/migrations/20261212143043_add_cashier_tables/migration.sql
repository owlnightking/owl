-- CreateTable
CREATE TABLE "bank_account" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "account_no" TEXT,
    "bank_name" TEXT,
    "min_balance" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "remark" TEXT,
    "created_at" TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMP(0),

    CONSTRAINT "bank_account_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payment_order" (
    "id" SERIAL NOT NULL,
    "direction" TEXT NOT NULL,
    "bank_account_id" INTEGER NOT NULL,
    "amount" DECIMAL(18,2) NOT NULL,
    "counterparty" TEXT,
    "summary" TEXT NOT NULL,
    "approval_no" TEXT,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "paid_at" TIMESTAMP(0),
    "occurred_at" TIMESTAMP(0) NOT NULL,
    "remark" TEXT,
    "operator_id" INTEGER,
    "created_at" TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMP(0),

    CONSTRAINT "payment_order_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "bank_statement" (
    "id" SERIAL NOT NULL,
    "bank_account_id" INTEGER NOT NULL,
    "occurred_at" TIMESTAMP(0) NOT NULL,
    "direction" TEXT NOT NULL,
    "amount" DECIMAL(18,2) NOT NULL,
    "counterparty" TEXT,
    "summary" TEXT,
    "matched_order_id" INTEGER,
    "matched_at" TIMESTAMP(0),
    "created_at" TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMP(0),

    CONSTRAINT "bank_statement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "bill" (
    "id" SERIAL NOT NULL,
    "bill_no" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "amount" DECIMAL(18,2) NOT NULL,
    "counterparty" TEXT,
    "due_at" TIMESTAMP(0),
    "status" TEXT NOT NULL DEFAULT 'holding',
    "remark" TEXT,
    "operator_id" INTEGER,
    "created_at" TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMP(0),

    CONSTRAINT "bill_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "payment_order_status_occurred_at_idx" ON "payment_order"("status", "occurred_at");

-- CreateIndex
CREATE INDEX "bank_statement_bank_account_id_occurred_at_idx" ON "bank_statement"("bank_account_id", "occurred_at");

-- CreateIndex
CREATE UNIQUE INDEX "bill_bill_no_key" ON "bill"("bill_no");

-- CreateIndex
CREATE INDEX "bill_status_due_at_idx" ON "bill"("status", "due_at");

-- AddForeignKey
ALTER TABLE "payment_order" ADD CONSTRAINT "payment_order_bank_account_id_fkey" FOREIGN KEY ("bank_account_id") REFERENCES "bank_account"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bank_statement" ADD CONSTRAINT "bank_statement_bank_account_id_fkey" FOREIGN KEY ("bank_account_id") REFERENCES "bank_account"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
