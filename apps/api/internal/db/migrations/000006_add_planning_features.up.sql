ALTER TABLE accounts
  ADD COLUMN kind varchar(20) NOT NULL DEFAULT 'debit_cash',
  ADD COLUMN track_balance boolean NOT NULL DEFAULT TRUE,
  ADD COLUMN credit_limit numeric(12,2),
  ADD COLUMN institution_key varchar(30),
  ADD COLUMN last_four varchar(4),
  ADD COLUMN is_hidden boolean NOT NULL DEFAULT FALSE
;

ALTER TABLE accounts
  ADD CONSTRAINT chk_accounts_kind
  CHECK (kind IN ('debit_cash', 'credit_card', 'tracking_only', 'unassigned'));

ALTER TABLE accounts
  ADD CONSTRAINT chk_accounts_credit_limit
  CHECK (credit_limit IS NULL OR credit_limit >= 0);

ALTER TABLE accounts
  ADD CONSTRAINT chk_accounts_last_four
  CHECK (last_four IS NULL OR last_four ~ '^[0-9]{4}$');

CREATE INDEX idx_accounts_visible_user
  ON accounts(user_id, created_at DESC, id DESC)
  WHERE deleted_at IS NULL AND is_hidden = FALSE;

ALTER TABLE movements
  ADD COLUMN occurred_at timestamptz NOT NULL DEFAULT (now())
;

UPDATE movements
SET occurred_at = created_at
WHERE occurred_at IS NULL;

ALTER TABLE movements
  ALTER COLUMN description SET DEFAULT '';

CREATE INDEX idx_movements_user_occurred
  ON movements(user_id, occurred_at DESC, id DESC)
  WHERE deleted_at IS NULL;

CREATE TABLE budgets (
  id uuid PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  name varchar(80) NOT NULL,
  amount_limit numeric(12,2) NOT NULL CHECK (amount_limit > 0),
  starts_on date NOT NULL,
  ends_on date NOT NULL,
  timezone varchar(64) NOT NULL DEFAULT 'America/Mexico_City',
  account_id uuid REFERENCES accounts(id) ON DELETE RESTRICT,
  category_id uuid REFERENCES categories(id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT (now()),
  updated_at timestamptz NOT NULL DEFAULT (now()),
  deleted_at timestamptz,
  CONSTRAINT chk_budgets_range CHECK (ends_on >= starts_on)
);

CREATE INDEX idx_budgets_user_range
  ON budgets(user_id, starts_on DESC, ends_on DESC)
  WHERE deleted_at IS NULL;

CREATE TABLE expense_drafts (
  id uuid PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  client_draft_id uuid NOT NULL,
  dedupe_key varchar(128) NOT NULL,
  source_channel varchar(30) NOT NULL,
  bank_key varchar(30),
  amount numeric(12,2),
  currency char(3),
  merchant_name varchar(200),
  occurred_at timestamptz NOT NULL,
  suggested_account_id uuid REFERENCES accounts(id) ON DELETE SET NULL,
  suggested_category_id uuid REFERENCES categories(id) ON DELETE SET NULL,
  parse_confidence varchar(20) NOT NULL,
  status varchar(20) NOT NULL DEFAULT 'pending',
  confirmed_movement_id uuid REFERENCES movements(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT (now()),
  updated_at timestamptz NOT NULL DEFAULT (now()),
  deleted_at timestamptz,
  CONSTRAINT expense_drafts_source_channel_check
    CHECK (source_channel IN ('android_notification', 'manual_quick')),
  CONSTRAINT expense_drafts_parse_confidence_check
    CHECK (parse_confidence IN ('high', 'partial', 'manual')),
  CONSTRAINT expense_drafts_status_check
    CHECK (status IN ('pending', 'confirmed', 'dismissed')),
  CONSTRAINT expense_drafts_unique_client UNIQUE (user_id, client_draft_id),
  CONSTRAINT expense_drafts_unique_dedupe UNIQUE (user_id, dedupe_key)
);

CREATE INDEX idx_expense_drafts_user_status
  ON expense_drafts(user_id, status, occurred_at DESC, id DESC)
  WHERE deleted_at IS NULL;
