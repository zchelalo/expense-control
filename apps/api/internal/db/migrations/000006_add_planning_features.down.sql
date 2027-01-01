DROP INDEX IF EXISTS idx_expense_drafts_user_status;
DROP TABLE IF EXISTS expense_drafts;
DROP INDEX IF EXISTS idx_budgets_user_range;
DROP TABLE IF EXISTS budgets;
DROP INDEX IF EXISTS idx_movements_user_occurred;
ALTER TABLE movements DROP COLUMN IF EXISTS occurred_at;
ALTER TABLE movements ALTER COLUMN description DROP DEFAULT;
DROP INDEX IF EXISTS idx_accounts_visible_user;
ALTER TABLE accounts DROP CONSTRAINT IF EXISTS chk_accounts_last_four;
ALTER TABLE accounts DROP CONSTRAINT IF EXISTS chk_accounts_credit_limit;
ALTER TABLE accounts DROP CONSTRAINT IF EXISTS chk_accounts_kind;
ALTER TABLE accounts
  DROP COLUMN IF EXISTS is_hidden,
  DROP COLUMN IF EXISTS last_four,
  DROP COLUMN IF EXISTS institution_key,
  DROP COLUMN IF EXISTS credit_limit,
  DROP COLUMN IF EXISTS track_balance,
  DROP COLUMN IF EXISTS kind;
