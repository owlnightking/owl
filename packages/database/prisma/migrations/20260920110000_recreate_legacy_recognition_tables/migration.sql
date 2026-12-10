-- 补齐 S1 认可中心时期经 db push 建表、从未进入迁移历史的 8 张表（旧 uuid 结构），
-- 使 prisma migrate dev 的 shadow 库能完整回放历史（缺表会导致 P3006，见 20260920120000）。
-- 守卫：dev 库这些表已存在（且已是 int id 终态），整块跳过；仅 shadow（表缺失）执行。
-- 后续 20260920120000 会把它们转换为 int id + 软删除终态，与 dev 库对齐。
DO $$
BEGIN
  IF to_regclass('public.badge') IS NULL THEN
    CREATE TABLE "badge" (
        "id" TEXT NOT NULL,
        "name" TEXT NOT NULL,
        "icon" TEXT,
        "description" TEXT,
        "coin_reward" INTEGER NOT NULL DEFAULT 0,
        "exp_reward" INTEGER NOT NULL DEFAULT 0,
        "enabled" BOOLEAN NOT NULL DEFAULT true,
        "sort_order" INTEGER NOT NULL DEFAULT 0,
        "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updated_at" TIMESTAMP(3) NOT NULL,

        CONSTRAINT "badge_pkey" PRIMARY KEY ("id")
    );
    CREATE TABLE "recognition" (
        "id" TEXT NOT NULL,
        "sender_id" TEXT NOT NULL,
        "receiver_id" TEXT NOT NULL,
        "badge_id" TEXT,
        "message" TEXT NOT NULL,
        "status" TEXT NOT NULL DEFAULT 'pending',
        "pinned" BOOLEAN NOT NULL DEFAULT false,
        "approver_id" TEXT,
        "approved_at" TIMESTAMP(3),
        "reject_reason" TEXT,
        "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updated_at" TIMESTAMP(3) NOT NULL,

        CONSTRAINT "recognition_pkey" PRIMARY KEY ("id")
    );
    CREATE TABLE "recognition_like" (
        "id" TEXT NOT NULL,
        "recognition_id" TEXT NOT NULL,
        "user_id" TEXT NOT NULL,
        "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

        CONSTRAINT "recognition_like_pkey" PRIMARY KEY ("id")
    );
    CREATE TABLE "coin_account" (
        "id" TEXT NOT NULL,
        "user_id" TEXT NOT NULL,
        "balance" INTEGER NOT NULL DEFAULT 0,
        "total_earned" INTEGER NOT NULL DEFAULT 0,
        "total_spent" INTEGER NOT NULL DEFAULT 0,
        "updated_at" TIMESTAMP(3) NOT NULL,

        CONSTRAINT "coin_account_pkey" PRIMARY KEY ("id")
    );
    CREATE TABLE "coin_transaction" (
        "id" TEXT NOT NULL,
        "account_id" TEXT NOT NULL,
        "type" TEXT NOT NULL,
        "amount" INTEGER NOT NULL,
        "balance" INTEGER NOT NULL,
        "source" TEXT NOT NULL,
        "reference_id" TEXT,
        "remark" TEXT,
        "operator_id" TEXT,
        "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

        CONSTRAINT "coin_transaction_pkey" PRIMARY KEY ("id")
    );
    CREATE TABLE "stamina_account" (
        "id" TEXT NOT NULL,
        "user_id" TEXT NOT NULL,
        "current" INTEGER NOT NULL DEFAULT 50,
        "max_stamina" INTEGER NOT NULL DEFAULT 50,
        "month" TEXT NOT NULL,
        "last_reset_at" TIMESTAMP(3),
        "updated_at" TIMESTAMP(3) NOT NULL,

        CONSTRAINT "stamina_account_pkey" PRIMARY KEY ("id")
    );
    CREATE TABLE "product" (
        "id" TEXT NOT NULL,
        "name" TEXT NOT NULL,
        "description" TEXT,
        "image" TEXT,
        "price" INTEGER NOT NULL,
        "stock" INTEGER NOT NULL DEFAULT 0,
        "enabled" BOOLEAN NOT NULL DEFAULT true,
        "sort_order" INTEGER NOT NULL DEFAULT 0,
        "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updated_at" TIMESTAMP(3) NOT NULL,

        CONSTRAINT "product_pkey" PRIMARY KEY ("id")
    );
    CREATE TABLE "exchange_order" (
        "id" TEXT NOT NULL,
        "user_id" TEXT NOT NULL,
        "product_id" TEXT NOT NULL,
        "quantity" INTEGER NOT NULL DEFAULT 1,
        "total_cost" INTEGER NOT NULL,
        "status" TEXT NOT NULL DEFAULT 'pending',
        "approver_id" TEXT,
        "approved_at" TIMESTAMP(3),
        "reject_reason" TEXT,
        "fulfilled_at" TIMESTAMP(3),
        "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updated_at" TIMESTAMP(3) NOT NULL,

        CONSTRAINT "exchange_order_pkey" PRIMARY KEY ("id")
    );
    CREATE INDEX "recognition_receiver_id_status_idx" ON "recognition"("receiver_id", "status");
    CREATE INDEX "recognition_created_at_idx" ON "recognition"("created_at");
    CREATE UNIQUE INDEX "recognition_like_recognition_id_user_id_key" ON "recognition_like"("recognition_id", "user_id");
    CREATE UNIQUE INDEX "coin_account_user_id_key" ON "coin_account"("user_id");
    CREATE INDEX "coin_transaction_account_id_created_at_idx" ON "coin_transaction"("account_id", "created_at");
    CREATE UNIQUE INDEX "stamina_account_user_id_key" ON "stamina_account"("user_id");
    CREATE INDEX "exchange_order_user_id_status_idx" ON "exchange_order"("user_id", "status");
    CREATE INDEX "exchange_order_status_created_at_idx" ON "exchange_order"("status", "created_at");
    ALTER TABLE "recognition" ADD CONSTRAINT "recognition_sender_id_fkey" FOREIGN KEY ("sender_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
    ALTER TABLE "recognition" ADD CONSTRAINT "recognition_receiver_id_fkey" FOREIGN KEY ("receiver_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
    ALTER TABLE "recognition" ADD CONSTRAINT "recognition_badge_id_fkey" FOREIGN KEY ("badge_id") REFERENCES "badge"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    ALTER TABLE "recognition_like" ADD CONSTRAINT "recognition_like_recognition_id_fkey" FOREIGN KEY ("recognition_id") REFERENCES "recognition"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    ALTER TABLE "recognition_like" ADD CONSTRAINT "recognition_like_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    ALTER TABLE "coin_account" ADD CONSTRAINT "coin_account_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
    ALTER TABLE "coin_transaction" ADD CONSTRAINT "coin_transaction_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "coin_account"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
    ALTER TABLE "stamina_account" ADD CONSTRAINT "stamina_account_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
    ALTER TABLE "exchange_order" ADD CONSTRAINT "exchange_order_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
    ALTER TABLE "exchange_order" ADD CONSTRAINT "exchange_order_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;
