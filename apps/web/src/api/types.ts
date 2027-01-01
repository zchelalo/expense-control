export type AccountKind = 'debit_cash' | 'credit_card' | 'tracking_only'

export interface Account {
  id: string
  name: string
  balance: number
  kind: AccountKind
  track_balance: boolean
  credit_limit?: number
  institution_key?: string
  last_four?: string
  created_at: string
  updated_at: string
}

export interface Category {
  id: string
  name: string
  user_id: string
  created_at: string
  updated_at: string
}

export interface Movement {
  id: string
  amount: number
  description: string
  occurred_at: string
  created_at: string
  updated_at: string
  movement_type_id: string
  movement_type_key: 'expense' | 'income'
  movement_type_name: string
  category_id: string
  category_name: string
  category_is_system: boolean
  account_id: string | null
  account_name: string | null
  account_kind: string
  account_track_balance: boolean
}

export interface Budget {
  id: string
  name: string
  amount_limit: number
  spent_amount: number
  remaining_amount: number
  percentage_used: number
  status: 'ok' | 'warning' | 'exceeded'
  starts_on: string
  ends_on: string
  timezone: string
  account_id?: string
  account_name?: string
  category_id?: string
  category_name?: string
  created_at: string
  updated_at: string
}

export interface Draft {
  id: string
  client_draft_id: string
  dedupe_key: string
  source_channel: string
  bank_key?: string
  amount?: number
  currency?: string
  merchant_name?: string
  occurred_at: string
  suggested_account_id?: string
  suggested_category_id?: string
  parse_confidence: 'high' | 'partial' | 'manual'
  status: 'pending' | 'confirmed' | 'dismissed'
  confirmed_movement_id?: string
  created_at: string
  updated_at: string
}

export interface MovementInput {
  amount: number
  type: 'expense' | 'income'
  account_id?: string | null
  category_id?: string | null
  description?: string
  occurred_at?: string
}

export interface MovementPatch {
  amount?: number
  account_id?: string
  category_id?: string
  description?: string
  occurred_at?: string
}

export interface BudgetInput {
  name: string
  amount_limit: number
  starts_on: string
  ends_on: string
  timezone: string
  account_id?: string | null
  category_id?: string | null
}

export interface AccountInput {
  name: string
  kind: AccountKind
  balance: number
  credit_limit?: number | null
  institution_key?: string | null
  last_four?: string | null
}

export interface DraftPatch {
  amount?: number
  merchant_name?: string
  occurred_at?: string
  suggested_account_id?: string
  suggested_category_id?: string
  parse_confidence?: 'high' | 'partial' | 'manual'
}
