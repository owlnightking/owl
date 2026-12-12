-- CreateTable
CREATE TABLE "account" (
    "id" SERIAL NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "parent_id" INTEGER,
    "direction" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "is_leaf" BOOLEAN NOT NULL DEFAULT true,
    "aux_types" JSONB,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "remark" TEXT,
    "created_at" TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMP(0),

    CONSTRAINT "account_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "voucher" (
    "id" SERIAL NOT NULL,
    "voucher_no" TEXT NOT NULL,
    "voucher_date" TIMESTAMP(0) NOT NULL,
    "period" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "source_type" TEXT NOT NULL DEFAULT 'manual',
    "source_id" TEXT,
    "prepared_by" INTEGER,
    "audited_by" INTEGER,
    "audited_at" TIMESTAMP(0),
    "posted_by" INTEGER,
    "posted_at" TIMESTAMP(0),
    "reversed_by" INTEGER,
    "reversed_at" TIMESTAMP(0),
    "reverse_of_id" INTEGER,
    "remark" TEXT,
    "created_at" TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMP(0),

    CONSTRAINT "voucher_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "voucher_item" (
    "id" SERIAL NOT NULL,
    "voucher_id" INTEGER NOT NULL,
    "account_id" INTEGER NOT NULL,
    "summary" TEXT NOT NULL,
    "debit_amount" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "credit_amount" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "aux_department_name" TEXT,
    "aux_supplier_name" TEXT,
    "aux_customer_name" TEXT,
    "aux_employee_id" INTEGER,
    "aux_employee_name" TEXT,
    "created_at" TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMP(0),

    CONSTRAINT "voucher_item_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "voucher_template" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "remark" TEXT,
    "created_at" TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMP(0),

    CONSTRAINT "voucher_template_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "voucher_template_item" (
    "id" SERIAL NOT NULL,
    "template_id" INTEGER NOT NULL,
    "account_id" INTEGER NOT NULL,
    "summary" TEXT NOT NULL,
    "direction" TEXT NOT NULL,
    "created_at" TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMP(0),

    CONSTRAINT "voucher_template_item_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "opening_balance" (
    "id" SERIAL NOT NULL,
    "account_id" INTEGER NOT NULL,
    "period" TEXT NOT NULL,
    "debit_amount" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "credit_amount" DECIMAL(18,2) NOT NULL DEFAULT 0,
    "remark" TEXT,
    "created_at" TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMP(0),

    CONSTRAINT "opening_balance_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "account_code_key" ON "account"("code");

-- CreateIndex
CREATE INDEX "account_parent_id_idx" ON "account"("parent_id");

-- CreateIndex
CREATE UNIQUE INDEX "voucher_voucher_no_key" ON "voucher"("voucher_no");

-- CreateIndex
CREATE INDEX "voucher_period_status_idx" ON "voucher"("period", "status");

-- CreateIndex
CREATE INDEX "voucher_source_type_source_id_idx" ON "voucher"("source_type", "source_id");

-- CreateIndex
CREATE INDEX "voucher_item_voucher_id_idx" ON "voucher_item"("voucher_id");

-- CreateIndex
CREATE INDEX "voucher_item_account_id_idx" ON "voucher_item"("account_id");

-- CreateIndex
CREATE UNIQUE INDEX "voucher_template_name_key" ON "voucher_template"("name");

-- CreateIndex
CREATE INDEX "voucher_template_item_template_id_idx" ON "voucher_template_item"("template_id");

-- CreateIndex
CREATE UNIQUE INDEX "opening_balance_account_id_period_key" ON "opening_balance"("account_id", "period");

-- AddForeignKey
ALTER TABLE "account" ADD CONSTRAINT "account_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "account"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "voucher" ADD CONSTRAINT "voucher_reverse_of_id_fkey" FOREIGN KEY ("reverse_of_id") REFERENCES "voucher"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "voucher_item" ADD CONSTRAINT "voucher_item_voucher_id_fkey" FOREIGN KEY ("voucher_id") REFERENCES "voucher"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "voucher_item" ADD CONSTRAINT "voucher_item_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "account"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "voucher_template_item" ADD CONSTRAINT "voucher_template_item_template_id_fkey" FOREIGN KEY ("template_id") REFERENCES "voucher_template"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "voucher_template_item" ADD CONSTRAINT "voucher_template_item_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "account"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "opening_balance" ADD CONSTRAINT "opening_balance_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "account"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
