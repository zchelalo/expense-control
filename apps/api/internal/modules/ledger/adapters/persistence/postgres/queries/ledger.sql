-- name: ListVisibleAccounts :many
SELECT
  id,
  name,
  balance,
  kind,
  track_balance,
  credit_limit,
  institution_key,
  last_four,
  created_at,
  updated_at
FROM accounts
WHERE user_id = sqlc.arg('user_id')
  AND deleted_at IS NULL
  AND is_hidden = FALSE
ORDER BY created_at ASC, id ASC
;

-- name: CreateLedgerAccount :exec
INSERT INTO accounts (
  id,
  name,
  balance,
  user_id,
  kind,
  track_balance,
  credit_limit,
  institution_key,
  last_four,
  is_hidden,
  created_at,
  updated_at
)
VALUES (
  sqlc.arg('id'),
  sqlc.arg('name'),
  sqlc.arg('balance'),
  sqlc.arg('user_id'),
  sqlc.arg('kind'),
  sqlc.arg('track_balance'),
  sqlc.narg('credit_limit'),
  sqlc.narg('institution_key'),
  sqlc.narg('last_four'),
  sqlc.arg('is_hidden'),
  sqlc.arg('created_at'),
  sqlc.arg('updated_at')
)
;

-- name: GetLedgerAccount :one
SELECT
  id,
  name,
  balance,
  kind,
  track_balance,
  credit_limit,
  institution_key,
  last_four,
  is_hidden,
  created_at,
  updated_at
FROM accounts
WHERE id = sqlc.arg('id')
  AND user_id = sqlc.arg('user_id')
  AND deleted_at IS NULL
;

-- name: GetHiddenAccount :one
SELECT
  id,
  name,
  balance,
  kind,
  track_balance,
  is_hidden
FROM accounts
WHERE user_id = sqlc.arg('user_id')
  AND is_hidden = TRUE
  AND deleted_at IS NULL
ORDER BY created_at ASC
LIMIT 1
;

-- name: AdjustLedgerAccountBalance :execrows
UPDATE accounts
SET
  balance = balance + sqlc.arg('delta'),
  updated_at = sqlc.arg('updated_at')
WHERE id = sqlc.arg('id')
  AND user_id = sqlc.arg('user_id')
  AND deleted_at IS NULL
  AND track_balance = TRUE
  AND is_hidden = FALSE
;

-- name: GetLedgerMovementTypeByKey :one
SELECT
  id,
  key,
  name
FROM movement_types
WHERE key = sqlc.arg('key')
  AND deleted_at IS NULL
;

-- name: EnsurePlainCategory :one
INSERT INTO categories (
  id,
  name,
  is_system,
  system_key,
  created_at,
  updated_at,
  deleted_at
)
VALUES (
  sqlc.arg('id'),
  sqlc.arg('name'),
  FALSE,
  NULL,
  sqlc.arg('created_at'),
  sqlc.arg('updated_at'),
  sqlc.narg('deleted_at')
)
ON CONFLICT (name) WHERE is_system = FALSE DO UPDATE
SET deleted_at = NULL
RETURNING id, name
;

-- name: GetPlainCategoryByName :one
SELECT id, name
FROM categories
WHERE name = sqlc.arg('name')
  AND is_system = FALSE
  AND deleted_at IS NULL
;

-- name: EnsureUserCategory :exec
INSERT INTO user_categories (
  user_id,
  category_id,
  created_at,
  updated_at,
  deleted_at
)
VALUES (
  sqlc.arg('user_id'),
  sqlc.arg('category_id'),
  sqlc.arg('created_at'),
  sqlc.arg('updated_at'),
  sqlc.narg('deleted_at')
)
ON CONFLICT (user_id, category_id) DO UPDATE
SET deleted_at = NULL,
    updated_at = EXCLUDED.updated_at
;

-- name: GetUserCategoryForLedger :one
SELECT
  c.id,
  c.name
FROM user_categories uc
INNER JOIN categories c
  ON c.id = uc.category_id
 AND c.deleted_at IS NULL
WHERE uc.user_id = sqlc.arg('user_id')
  AND uc.category_id = sqlc.arg('category_id')
  AND uc.deleted_at IS NULL
  AND c.is_system = FALSE
;

-- name: InsertLedgerMovement :exec
INSERT INTO movements (
  id,
  amount,
  description,
  movement_type_id,
  category_id,
  account_id,
  user_id,
  occurred_at,
  created_at,
  updated_at
)
VALUES (
  sqlc.arg('id'),
  sqlc.arg('amount'),
  sqlc.arg('description'),
  sqlc.arg('movement_type_id'),
  sqlc.arg('category_id'),
  sqlc.arg('account_id'),
  sqlc.arg('user_id'),
  sqlc.arg('occurred_at'),
  sqlc.arg('created_at'),
  sqlc.arg('updated_at')
)
;

-- name: GetLedgerMovement :one
SELECT
  m.id,
  m.amount,
  m.description,
  m.occurred_at,
  m.created_at,
  m.updated_at,
  mt.id AS movement_type_id,
  mt.key AS movement_type_key,
  mt.name AS movement_type_name,
  c.id AS category_id,
  c.name AS category_name,
  c.is_system AS category_is_system,
  a.id AS account_id,
  a.name AS account_name,
  a.is_hidden AS account_is_hidden,
  a.kind AS account_kind,
  a.track_balance AS account_track_balance
FROM movements m
INNER JOIN movement_types mt
  ON mt.id = m.movement_type_id
 AND mt.deleted_at IS NULL
INNER JOIN categories c
  ON c.id = m.category_id
 AND c.deleted_at IS NULL
INNER JOIN accounts a
  ON a.id = m.account_id
 AND a.deleted_at IS NULL
WHERE m.id = sqlc.arg('id')
  AND m.user_id = sqlc.arg('user_id')
  AND m.deleted_at IS NULL
;

-- name: ListLedgerMovements :many
SELECT
  m.id,
  m.amount,
  m.description,
  m.occurred_at,
  m.created_at,
  m.updated_at,
  mt.id AS movement_type_id,
  mt.key AS movement_type_key,
  mt.name AS movement_type_name,
  c.id AS category_id,
  c.name AS category_name,
  c.is_system AS category_is_system,
  a.id AS account_id,
  a.name AS account_name,
  a.is_hidden AS account_is_hidden,
  a.kind AS account_kind,
  a.track_balance AS account_track_balance
FROM movements m
INNER JOIN movement_types mt
  ON mt.id = m.movement_type_id
 AND mt.deleted_at IS NULL
INNER JOIN categories c
  ON c.id = m.category_id
 AND c.deleted_at IS NULL
INNER JOIN accounts a
  ON a.id = m.account_id
 AND a.deleted_at IS NULL
WHERE m.user_id = sqlc.arg('user_id')
  AND m.deleted_at IS NULL
  AND (
    sqlc.narg('account_id')::uuid IS NULL
    OR m.account_id = sqlc.narg('account_id')::uuid
  )
  AND (
    sqlc.narg('category_id')::uuid IS NULL
    OR m.category_id = sqlc.narg('category_id')::uuid
  )
  AND (
    sqlc.narg('date_from')::timestamptz IS NULL
    OR m.occurred_at >= sqlc.narg('date_from')::timestamptz
  )
  AND (
    sqlc.narg('date_to')::timestamptz IS NULL
    OR m.occurred_at <= sqlc.narg('date_to')::timestamptz
  )
ORDER BY m.occurred_at DESC, m.created_at DESC, m.id DESC
LIMIT sqlc.arg('limit_count')
;

-- name: UpdateLedgerMovement :execrows
UPDATE movements
SET
  amount = sqlc.arg('amount'),
  description = sqlc.arg('description'),
  category_id = sqlc.arg('category_id'),
  account_id = sqlc.arg('account_id'),
  occurred_at = sqlc.arg('occurred_at'),
  updated_at = sqlc.arg('updated_at')
WHERE id = sqlc.arg('id')
  AND user_id = sqlc.arg('user_id')
  AND deleted_at IS NULL
;

-- name: SoftDeleteLedgerMovement :execrows
UPDATE movements
SET
  deleted_at = sqlc.arg('deleted_at'),
  updated_at = sqlc.arg('updated_at')
WHERE id = sqlc.arg('id')
  AND user_id = sqlc.arg('user_id')
  AND deleted_at IS NULL
;

-- name: ListLedgerBudgets :many
SELECT
  b.id,
  b.name,
  b.amount_limit,
  b.starts_on,
  b.ends_on,
  b.timezone,
  b.account_id,
  a.name AS account_name,
  b.category_id,
  c.name AS category_name,
  b.created_at,
  b.updated_at,
  COALESCE((
    SELECT SUM(m.amount)
    FROM movements m
    INNER JOIN movement_types mt
      ON mt.id = m.movement_type_id
     AND mt.key = 'expense'
     AND mt.deleted_at IS NULL
    WHERE m.user_id = b.user_id
      AND m.deleted_at IS NULL
      AND (m.occurred_at AT TIME ZONE b.timezone)::date BETWEEN b.starts_on AND b.ends_on
      AND (b.account_id IS NULL OR m.account_id = b.account_id)
      AND (b.category_id IS NULL OR m.category_id = b.category_id)
  ), 0)::numeric AS spent_amount
FROM budgets b
LEFT JOIN accounts a
  ON a.id = b.account_id
 AND a.deleted_at IS NULL
LEFT JOIN categories c
  ON c.id = b.category_id
 AND c.deleted_at IS NULL
WHERE b.user_id = sqlc.arg('user_id')
  AND b.deleted_at IS NULL
ORDER BY b.starts_on DESC, b.created_at DESC, b.id DESC
;

-- name: GetLedgerBudget :one
SELECT
  b.id,
  b.name,
  b.amount_limit,
  b.starts_on,
  b.ends_on,
  b.timezone,
  b.account_id,
  a.name AS account_name,
  b.category_id,
  c.name AS category_name,
  b.created_at,
  b.updated_at,
  COALESCE((
    SELECT SUM(m.amount)
    FROM movements m
    INNER JOIN movement_types mt
      ON mt.id = m.movement_type_id
     AND mt.key = 'expense'
     AND mt.deleted_at IS NULL
    WHERE m.user_id = b.user_id
      AND m.deleted_at IS NULL
      AND (m.occurred_at AT TIME ZONE b.timezone)::date BETWEEN b.starts_on AND b.ends_on
      AND (b.account_id IS NULL OR m.account_id = b.account_id)
      AND (b.category_id IS NULL OR m.category_id = b.category_id)
  ), 0)::numeric AS spent_amount
FROM budgets b
LEFT JOIN accounts a
  ON a.id = b.account_id
 AND a.deleted_at IS NULL
LEFT JOIN categories c
  ON c.id = b.category_id
 AND c.deleted_at IS NULL
WHERE b.id = sqlc.arg('id')
  AND b.user_id = sqlc.arg('user_id')
  AND b.deleted_at IS NULL
;

-- name: InsertLedgerBudget :exec
INSERT INTO budgets (
  id,
  user_id,
  name,
  amount_limit,
  starts_on,
  ends_on,
  timezone,
  account_id,
  category_id,
  created_at,
  updated_at
)
VALUES (
  sqlc.arg('id'),
  sqlc.arg('user_id'),
  sqlc.arg('name'),
  sqlc.arg('amount_limit'),
  sqlc.arg('starts_on'),
  sqlc.arg('ends_on'),
  sqlc.arg('timezone'),
  sqlc.narg('account_id'),
  sqlc.narg('category_id'),
  sqlc.arg('created_at'),
  sqlc.arg('updated_at')
)
;

-- name: UpdateLedgerBudget :execrows
UPDATE budgets
SET
  name = sqlc.arg('name'),
  amount_limit = sqlc.arg('amount_limit'),
  starts_on = sqlc.arg('starts_on'),
  ends_on = sqlc.arg('ends_on'),
  timezone = sqlc.arg('timezone'),
  account_id = sqlc.narg('account_id'),
  category_id = sqlc.narg('category_id'),
  updated_at = sqlc.arg('updated_at')
WHERE id = sqlc.arg('id')
  AND user_id = sqlc.arg('user_id')
  AND deleted_at IS NULL
;

-- name: SoftDeleteLedgerBudget :execrows
UPDATE budgets
SET
  deleted_at = sqlc.arg('deleted_at'),
  updated_at = sqlc.arg('updated_at')
WHERE id = sqlc.arg('id')
  AND user_id = sqlc.arg('user_id')
  AND deleted_at IS NULL
;

-- name: GetLedgerDraftByClientOrDedupe :one
SELECT
  id,
  user_id,
  client_draft_id,
  dedupe_key,
  source_channel,
  bank_key,
  amount,
  currency,
  merchant_name,
  occurred_at,
  suggested_account_id,
  suggested_category_id,
  parse_confidence,
  status,
  confirmed_movement_id,
  created_at,
  updated_at
FROM expense_drafts
WHERE user_id = sqlc.arg('user_id')
  AND deleted_at IS NULL
  AND (
    client_draft_id = sqlc.arg('client_draft_id')
    OR dedupe_key = sqlc.arg('dedupe_key')
  )
ORDER BY created_at ASC
LIMIT 1
;

-- name: GetLedgerDraftByID :one
SELECT
  id,
  user_id,
  client_draft_id,
  dedupe_key,
  source_channel,
  bank_key,
  amount,
  currency,
  merchant_name,
  occurred_at,
  suggested_account_id,
  suggested_category_id,
  parse_confidence,
  status,
  confirmed_movement_id,
  created_at,
  updated_at
FROM expense_drafts
WHERE id = sqlc.arg('id')
  AND user_id = sqlc.arg('user_id')
  AND deleted_at IS NULL
;

-- name: GetLedgerDraftForUpdate :one
SELECT
  id,
  user_id,
  client_draft_id,
  dedupe_key,
  source_channel,
  bank_key,
  amount,
  currency,
  merchant_name,
  occurred_at,
  suggested_account_id,
  suggested_category_id,
  parse_confidence,
  status,
  confirmed_movement_id,
  created_at,
  updated_at
FROM expense_drafts
WHERE id = sqlc.arg('id')
  AND user_id = sqlc.arg('user_id')
  AND deleted_at IS NULL
FOR UPDATE
;

-- name: InsertLedgerDraft :one
INSERT INTO expense_drafts (
  id,
  user_id,
  client_draft_id,
  dedupe_key,
  source_channel,
  bank_key,
  amount,
  currency,
  merchant_name,
  occurred_at,
  suggested_account_id,
  suggested_category_id,
  parse_confidence,
  status,
  created_at,
  updated_at
)
VALUES (
  sqlc.arg('id'),
  sqlc.arg('user_id'),
  sqlc.arg('client_draft_id'),
  sqlc.arg('dedupe_key'),
  sqlc.arg('source_channel'),
  sqlc.narg('bank_key'),
  sqlc.narg('amount'),
  sqlc.narg('currency'),
  sqlc.narg('merchant_name'),
  sqlc.arg('occurred_at'),
  sqlc.narg('suggested_account_id'),
  sqlc.narg('suggested_category_id'),
  sqlc.arg('parse_confidence'),
  'pending',
  sqlc.arg('created_at'),
  sqlc.arg('updated_at')
)
RETURNING
  id,
  user_id,
  client_draft_id,
  dedupe_key,
  source_channel,
  bank_key,
  amount,
  currency,
  merchant_name,
  occurred_at,
  suggested_account_id,
  suggested_category_id,
  parse_confidence,
  status,
  confirmed_movement_id,
  created_at,
  updated_at
;

-- name: ListLedgerDrafts :many
SELECT
  id,
  user_id,
  client_draft_id,
  dedupe_key,
  source_channel,
  bank_key,
  amount,
  currency,
  merchant_name,
  occurred_at,
  suggested_account_id,
  suggested_category_id,
  parse_confidence,
  status,
  confirmed_movement_id,
  created_at,
  updated_at
FROM expense_drafts
WHERE user_id = sqlc.arg('user_id')
  AND deleted_at IS NULL
  AND (
    sqlc.narg('status')::text IS NULL
    OR status = sqlc.narg('status')::text
  )
ORDER BY occurred_at DESC, created_at DESC, id DESC
LIMIT sqlc.arg('limit_count')
;

-- name: UpdateLedgerDraft :one
UPDATE expense_drafts
SET
  amount = sqlc.narg('amount'),
  merchant_name = sqlc.narg('merchant_name'),
  occurred_at = sqlc.arg('occurred_at'),
  suggested_account_id = sqlc.narg('suggested_account_id'),
  suggested_category_id = sqlc.narg('suggested_category_id'),
  parse_confidence = sqlc.arg('parse_confidence'),
  updated_at = sqlc.arg('updated_at')
WHERE id = sqlc.arg('id')
  AND user_id = sqlc.arg('user_id')
  AND deleted_at IS NULL
  AND status = 'pending'
RETURNING
  id,
  user_id,
  client_draft_id,
  dedupe_key,
  source_channel,
  bank_key,
  amount,
  currency,
  merchant_name,
  occurred_at,
  suggested_account_id,
  suggested_category_id,
  parse_confidence,
  status,
  confirmed_movement_id,
  created_at,
  updated_at
;

-- name: MarkLedgerDraftConfirmed :execrows
UPDATE expense_drafts
SET
  status = 'confirmed',
  confirmed_movement_id = sqlc.arg('confirmed_movement_id'),
  updated_at = sqlc.arg('updated_at')
WHERE id = sqlc.arg('id')
  AND user_id = sqlc.arg('user_id')
  AND status = 'pending'
  AND deleted_at IS NULL
;

-- name: MarkLedgerDraftDismissed :execrows
UPDATE expense_drafts
SET
  status = 'dismissed',
  updated_at = sqlc.arg('updated_at')
WHERE id = sqlc.arg('id')
  AND user_id = sqlc.arg('user_id')
  AND status = 'pending'
  AND deleted_at IS NULL
;
