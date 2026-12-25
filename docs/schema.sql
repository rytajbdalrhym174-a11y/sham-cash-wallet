-- تفعيل توليد المعرّفات الفريدة UUID
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. جدول المستخدمين
CREATE TABLE users (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    full_name       VARCHAR(120) NOT NULL,
    phone           VARCHAR(20) NOT NULL UNIQUE,
    password_hash   TEXT NOT NULL,
    pin_hash        TEXT,
    kyc_status      VARCHAR(20) NOT NULL DEFAULT 'PENDING'
                    CHECK (kyc_status IN ('PENDING', 'VERIFIED', 'REJECTED')),
    status          VARCHAR(20) NOT NULL DEFAULT 'ACTIVE'
                    CHECK (status IN ('ACTIVE', 'FROZEN', 'CLOSED')),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. جدول المحافظ (يدعم أكثر من عملة مثل SYP و USD)
CREATE TABLE wallets (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id         UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    currency        CHAR(3) NOT NULL CHECK (currency IN ('SYP', 'USD')),
    balance         NUMERIC(18, 2) NOT NULL DEFAULT 0.00 CHECK (balance >= 0),
    wallet_number   VARCHAR(24) NOT NULL UNIQUE,
    status          VARCHAR(20) NOT NULL DEFAULT 'ACTIVE'
                    CHECK (status IN ('ACTIVE', 'FROZEN')),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (user_id, currency)
);

-- 3. جدول المعاملات (رأس العملية)
CREATE TABLE transactions (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    reference_no        VARCHAR(40) NOT NULL UNIQUE,
    idempotency_key     VARCHAR(100) NOT NULL UNIQUE,
    type                VARCHAR(20) NOT NULL
                        CHECK (type IN ('DEPOSIT', 'WITHDRAW', 'TRANSFER', 'FEE', 'REVERSAL')),
    status              VARCHAR(20) NOT NULL DEFAULT 'PENDING'
                        CHECK (status IN ('PENDING', 'COMPLETED', 'FAILED', 'REVERSED')),
    source_wallet_id    UUID REFERENCES wallets(id) ON DELETE RESTRICT,
    target_wallet_id    UUID REFERENCES wallets(id) ON DELETE RESTRICT,
    currency            CHAR(3) NOT NULL CHECK (currency IN ('SYP', 'USD')),
    amount              NUMERIC(18, 2) NOT NULL CHECK (amount > 0),
    fee_amount          NUMERIC(18, 2) NOT NULL DEFAULT 0.00 CHECK (fee_amount >= 0),
    note                TEXT,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    completed_at        TIMESTAMPTZ,
    CHECK (source_wallet_id IS DISTINCT FROM target_wallet_id)
);

-- 4. جدول الدفتر المحاسبي
CREATE TABLE ledger_entries (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    transaction_id  UUID NOT NULL REFERENCES transactions(id) ON DELETE RESTRICT,
    wallet_id       UUID NOT NULL REFERENCES wallets(id) ON DELETE RESTRICT,
    direction       VARCHAR(10) NOT NULL CHECK (direction IN ('DEBIT', 'CREDIT')),
    amount          NUMERIC(18, 2) NOT NULL CHECK (amount > 0),
    balance_before  NUMERIC(18, 2) NOT NULL,
    balance_after   NUMERIC(18, 2) NOT NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_wallets_user_id ON wallets(user_id);
CREATE INDEX idx_transactions_source_wallet ON transactions(source_wallet_id, created_at DESC);
CREATE INDEX idx_transactions_target_wallet ON transactions(target_wallet_id, created_at DESC);
CREATE INDEX idx_ledger_wallet_created ON ledger_entries(wallet_id, created_at DESC);
