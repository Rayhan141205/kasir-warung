-- CreateTable
CREATE TABLE "users" (
    "id" BIGSERIAL NOT NULL,
    "username" VARCHAR(50) NOT NULL,
    "password_hash" VARCHAR(255) NOT NULL,
    "recovery_code_hash" VARCHAR(255),
    "role" VARCHAR(10) NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "email" VARCHAR(100),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "products" (
    "id" BIGSERIAL NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "category" VARCHAR(50) NOT NULL DEFAULT 'Lain-lain',
    "harga_jual" BIGINT NOT NULL,
    "harga_modal" BIGINT NOT NULL,
    "stok" INTEGER NOT NULL DEFAULT 0,
    "satuan" VARCHAR(20) NOT NULL DEFAULT 'pcs',
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "products_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "debtors" (
    "id" BIGSERIAL NOT NULL,
    "nama" VARCHAR(100) NOT NULL,
    "catatan" VARCHAR(150),
    "total_hutang" BIGINT NOT NULL DEFAULT 0,
    "total_cicilan" BIGINT NOT NULL DEFAULT 0,
    "sisa" BIGINT NOT NULL DEFAULT 0,
    "status" VARCHAR(20) NOT NULL DEFAULT 'Belum Lunas',
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "debtors_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "transactions" (
    "id" BIGSERIAL NOT NULL,
    "user_id" BIGINT NOT NULL,
    "debtor_id" BIGINT,
    "client_tx_id" VARCHAR(64),
    "tanggal" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "metode" VARCHAR(20) NOT NULL,
    "total" BIGINT NOT NULL,
    "uang_bayar" BIGINT,
    "kembalian" BIGINT,
    "status" VARCHAR(15) NOT NULL DEFAULT 'completed',

    CONSTRAINT "transactions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "transaction_items" (
    "id" BIGSERIAL NOT NULL,
    "transaction_id" BIGINT NOT NULL,
    "product_id" BIGINT NOT NULL,
    "product_name_snapshot" VARCHAR(100) NOT NULL,
    "qty" INTEGER NOT NULL,
    "harga_jual_snapshot" BIGINT NOT NULL,
    "harga_modal_snapshot" BIGINT NOT NULL,
    "subtotal" BIGINT NOT NULL,

    CONSTRAINT "transaction_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "debt_payments" (
    "id" BIGSERIAL NOT NULL,
    "debtor_id" BIGINT NOT NULL,
    "user_id" BIGINT NOT NULL,
    "jumlah_cicilan" BIGINT NOT NULL,
    "sisa_setelah_cicilan" BIGINT NOT NULL,
    "metode_pembayaran" VARCHAR(20) NOT NULL DEFAULT 'Tunai',
    "tanggal_cicilan" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "catatan" VARCHAR(150),

    CONSTRAINT "debt_payments_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE INDEX "idx_products_category_active" ON "products"("category", "is_active");

-- CreateIndex
CREATE UNIQUE INDEX "transactions_client_tx_id_key" ON "transactions"("client_tx_id");

-- CreateIndex
CREATE INDEX "idx_transactions_tanggal" ON "transactions"("tanggal" DESC);

-- CreateIndex
CREATE INDEX "idx_transactions_user_id" ON "transactions"("user_id");

-- CreateIndex
CREATE INDEX "idx_transaction_items_transaction_id" ON "transaction_items"("transaction_id");

-- CreateIndex
CREATE INDEX "idx_transaction_items_product_id" ON "transaction_items"("product_id");

-- CreateIndex
CREATE INDEX "idx_debt_payments_debtor_tanggal" ON "debt_payments"("debtor_id", "tanggal_cicilan" DESC);

-- CreateIndex
CREATE INDEX "idx_debt_payments_user_id" ON "debt_payments"("user_id");

-- AddForeignKey
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_debtor_id_fkey" FOREIGN KEY ("debtor_id") REFERENCES "debtors"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transaction_items" ADD CONSTRAINT "transaction_items_transaction_id_fkey" FOREIGN KEY ("transaction_id") REFERENCES "transactions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transaction_items" ADD CONSTRAINT "transaction_items_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "debt_payments" ADD CONSTRAINT "debt_payments_debtor_id_fkey" FOREIGN KEY ("debtor_id") REFERENCES "debtors"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "debt_payments" ADD CONSTRAINT "debt_payments_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


ALTER TABLE "users"
  ADD CONSTRAINT "chk_users_role" CHECK ("role" IN ('owner', 'kasir'));

ALTER TABLE "products"
  ADD CONSTRAINT "chk_products_harga_jual" CHECK ("harga_jual" > 0),
  ADD CONSTRAINT "chk_products_harga_modal" CHECK ("harga_modal" >= 0),
  ADD CONSTRAINT "chk_products_stok" CHECK ("stok" >= 0);

ALTER TABLE "debtors"
  ADD CONSTRAINT "chk_debtors_total_hutang" CHECK ("total_hutang" >= 0),
  ADD CONSTRAINT "chk_debtors_total_cicilan" CHECK ("total_cicilan" >= 0),
  ADD CONSTRAINT "chk_debtors_sisa" CHECK ("sisa" >= 0),
  ADD CONSTRAINT "chk_debtors_status" CHECK ("status" IN ('Belum Lunas', 'Lunas')),
  ADD CONSTRAINT "chk_debtors_balance" CHECK ("total_cicilan" <= "total_hutang" AND "sisa" = "total_hutang" - "total_cicilan");

ALTER TABLE "transactions"
  ADD CONSTRAINT "chk_transactions_metode" CHECK ("metode" IN ('Tunai', 'QRIS', 'Kasbon')),
  ADD CONSTRAINT "chk_transactions_total" CHECK ("total" > 0),
  ADD CONSTRAINT "chk_transactions_uang_bayar" CHECK ("uang_bayar" IS NULL OR "uang_bayar" >= 0),
  ADD CONSTRAINT "chk_transactions_kembalian" CHECK ("kembalian" IS NULL OR "kembalian" >= 0),
  ADD CONSTRAINT "chk_transactions_status" CHECK ("status" IN ('completed', 'void')),
  ADD CONSTRAINT "chk_kasbon_debtor" CHECK (
    ("metode" = 'Kasbon' AND "debtor_id" IS NOT NULL) OR
    ("metode" <> 'Kasbon' AND "debtor_id" IS NULL)
  ),
  ADD CONSTRAINT "chk_tunai_bayar" CHECK (
    "metode" <> 'Tunai' OR
    ("uang_bayar" IS NOT NULL AND "uang_bayar" >= "total" AND "kembalian" = "uang_bayar" - "total")
  );

ALTER TABLE "transaction_items"
  ADD CONSTRAINT "chk_transaction_items_qty" CHECK ("qty" > 0),
  ADD CONSTRAINT "chk_transaction_items_harga_jual" CHECK ("harga_jual_snapshot" > 0),
  ADD CONSTRAINT "chk_transaction_items_harga_modal" CHECK ("harga_modal_snapshot" >= 0),
  ADD CONSTRAINT "chk_transaction_items_subtotal" CHECK ("subtotal" = "qty"::BIGINT * "harga_jual_snapshot");

ALTER TABLE "debt_payments"
  ADD CONSTRAINT "chk_debt_payments_jumlah" CHECK ("jumlah_cicilan" > 0),
  ADD CONSTRAINT "chk_debt_payments_sisa" CHECK ("sisa_setelah_cicilan" >= 0),
  ADD CONSTRAINT "chk_debt_payments_metode" CHECK ("metode_pembayaran" IN ('Tunai', 'QRIS'));

CREATE UNIQUE INDEX "idx_users_username_lower" ON "users" (LOWER("username"));
CREATE UNIQUE INDEX "idx_debtors_nama_catatan" ON "debtors" (LOWER("nama"), COALESCE(LOWER("catatan"), '')) WHERE "is_active" = TRUE;
CREATE INDEX "idx_transactions_debtor_id" ON "transactions" ("debtor_id") WHERE "debtor_id" IS NOT NULL;