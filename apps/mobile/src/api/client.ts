import type {
  Account,
  Budget,
  Category,
  Draft,
  Movement,
  QueuedDraft,
} from '../types'
import { clearTokens, loadTokens, saveTokens, type Tokens } from './tokens'

const API_URL = (
  process.env.EXPO_PUBLIC_API_URL ?? 'http://10.0.2.2:8000'
).replace(/\/$/, '')

interface Envelope<T> {
  data?: T
  error?: { code?: string; message?: string }
}

async function parseEnvelope<T>(response: Response): Promise<T> {
  if (response.status === 204) return undefined as T
  let body: Envelope<T> | null = null
  try {
    body = (await response.json()) as Envelope<T>
  } catch {
    body = null
  }
  if (!response.ok) {
    throw new Error(body?.error?.message ?? `Error HTTP ${response.status}`)
  }
  return body?.data as T
}

async function loginRequest(
  path: '/auth/login' | '/auth/register',
  email: string,
  password: string,
): Promise<void> {
  const response = await fetch(`${API_URL}/api/v1${path}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Auth-Mode': 'mobile',
    },
    body: JSON.stringify({ email, password }),
  })
  const data = await parseEnvelope<{
    access_token?: string
    refresh_token?: string
  }>(response)
  if (!data?.access_token || !data?.refresh_token) {
    throw new Error('La API no devolvió tokens de sesión.')
  }
  await saveTokens({
    accessToken: data.access_token,
    refreshToken: data.refresh_token,
  })
}

export function login(email: string, password: string): Promise<void> {
  return loginRequest('/auth/login', email, password)
}

export function register(email: string, password: string): Promise<void> {
  return loginRequest('/auth/register', email, password)
}

export async function logout(): Promise<void> {
  const tokens = await loadTokens()
  if (tokens) {
    try {
      await fetch(`${API_URL}/api/v1/auth/logout`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Auth-Mode': 'mobile',
          'X-Access-Token': tokens.accessToken,
        },
        body: JSON.stringify({ refresh_token: tokens.refreshToken }),
      })
    } catch {
      // Local sign-out must still succeed while offline.
    }
  }
  await clearTokens()
}

async function refreshTokens(tokens: Tokens): Promise<Tokens | null> {
  try {
    const response = await fetch(`${API_URL}/api/v1/auth/refresh`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Auth-Mode': 'mobile',
      },
      body: JSON.stringify({ refresh_token: tokens.refreshToken }),
    })
    const data = await parseEnvelope<{
      access_token?: string
      refresh_token?: string
    }>(response)
    if (!data?.access_token || !data?.refresh_token) return null
    const next = {
      accessToken: data.access_token,
      refreshToken: data.refresh_token,
    }
    await saveTokens(next)
    return next
  } catch {
    return null
  }
}

async function authorizedRequest<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const tokens = await loadTokens()
  if (!tokens) throw new Error('Inicia sesión para continuar.')
  const run = (current: Tokens) =>
    fetch(`${API_URL}/api/v1${path}`, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        'X-Auth-Mode': 'mobile',
        'X-Access-Token': current.accessToken,
        ...init.headers,
      },
    })

  let response = await run(tokens)
  if (response.status === 401) {
    const refreshed = await refreshTokens(tokens)
    if (refreshed) response = await run(refreshed)
  }
  return parseEnvelope<T>(response)
}

export async function listAccounts(): Promise<Account[]> {
  const data = await authorizedRequest<{ accounts: Account[] }>('/accounts')
  return data.accounts
}

export async function listCategories(): Promise<Category[]> {
  const data = await authorizedRequest<{ categories: Category[] }>(
    '/category?limit=200',
  )
  return data.categories.filter((category) => category.name !== 'Sin categoría')
}

export async function listMovements(): Promise<Movement[]> {
  const data = await authorizedRequest<{ movements: Movement[] }>(
    '/movements?limit=20',
  )
  return data.movements
}

export async function createMovement(input: {
  amount: number
  type: 'expense' | 'income'
  account_id?: string | null
  category_id?: string | null
  description?: string
  occurred_at?: string
}): Promise<Movement> {
  return authorizedRequest<Movement>('/movements', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

export async function listBudgets(): Promise<Budget[]> {
  const data = await authorizedRequest<{ budgets: Budget[] }>('/budgets')
  return data.budgets
}

export async function listDrafts(): Promise<Draft[]> {
  const data = await authorizedRequest<{ drafts: Draft[] }>(
    '/drafts?status=pending',
  )
  return data.drafts
}

export async function updateDraft(
  id: string,
  patch: Record<string, unknown>,
): Promise<Draft> {
  return authorizedRequest<Draft>(`/drafts/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(patch),
  })
}

export async function confirmDraft(id: string): Promise<Movement> {
  return authorizedRequest<Movement>(`/drafts/${id}/confirm`, {
    method: 'POST',
  })
}

export async function dismissDraft(id: string): Promise<void> {
  await authorizedRequest<void>(`/drafts/${id}/dismiss`, { method: 'POST' })
}

export async function syncDrafts(drafts: QueuedDraft[]): Promise<void> {
  if (drafts.length === 0) return
  await authorizedRequest<{ drafts: Draft[] }>('/drafts/batch', {
    method: 'POST',
    body: JSON.stringify({ drafts }),
  })
}
