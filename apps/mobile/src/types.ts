export interface Account {
  id: string
  name: string
  balance: number
  kind: 'debit_cash' | 'credit_card' | 'tracking_only'
  track_balance: boolean
  credit_limit?: number
  institution_key?: string
  last_four?: string
}

export interface Category {
  id: string
  name: string
}

export interface Movement {
  id: string
  amount: number
  description: string
  occurred_at: string
  movement_type_key: 'expense' | 'income'
  category_name: string
  account_name?: string | null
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
  account_name?: string
  category_name?: string
}

export interface Draft {
  id: string
  amount?: number
  merchant_name?: string
  bank_key?: string
  occurred_at: string
  parse_confidence: 'high' | 'partial' | 'manual'
  suggested_account_id?: string
  suggested_category_id?: string
  status: 'pending' | 'confirmed' | 'dismissed'
}

export interface QueuedDraft {
  client_draft_id: string
  dedupe_key: string
  source_channel: 'android_notification'
  bank_key?: string
  amount?: number
  currency?: string
  merchant_name?: string
  occurred_at: string
  parse_confidence: 'high' | 'partial'
}
