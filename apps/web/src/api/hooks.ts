import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ApiError, api } from './client'
import type {
  Account,
  AccountInput,
  Budget,
  BudgetInput,
  Category,
  Draft,
  DraftPatch,
  Movement,
  MovementInput,
  MovementPatch,
} from './types'

export interface MovementFilters {
  accountId?: string
  categoryId?: string
  from?: string
  to?: string
}

export function useSession() {
  return useQuery({
    queryKey: ['ledger', 'session'],
    queryFn: () => api<{ accounts: Account[] }>('/accounts'),
    retry: false,
    staleTime: 30_000,
  })
}

export function useAccounts(enabled = true) {
  return useQuery({
    queryKey: ['ledger', 'accounts'],
    queryFn: () =>
      api<{ accounts: Account[] }>('/accounts').then((r) => r.accounts),
    enabled,
  })
}

export function useCategories(enabled = true) {
  return useQuery({
    queryKey: ['categories'],
    queryFn: () =>
      api<{ categories: Category[] }>('/category?limit=200').then((r) =>
        r.categories.filter((category) => category.name !== 'Sin categoría'),
      ),
    enabled,
  })
}

export function useMovements(filters: MovementFilters, enabled = true) {
  return useQuery({
    queryKey: ['ledger', 'movements', filters],
    queryFn: () => {
      const params = new URLSearchParams()
      if (filters.accountId) params.set('account_id', filters.accountId)
      if (filters.categoryId) params.set('category_id', filters.categoryId)
      if (filters.from) params.set('from', filters.from)
      if (filters.to) params.set('to', filters.to)
      const query = params.toString()
      return api<{ movements: Movement[] }>(
        `/movements${query ? `?${query}` : ''}`,
      ).then((r) => r.movements)
    },
    enabled,
  })
}

export function useBudgets(enabled = true) {
  return useQuery({
    queryKey: ['ledger', 'budgets'],
    queryFn: () =>
      api<{ budgets: Budget[] }>('/budgets').then((r) => r.budgets),
    enabled,
  })
}

export function useDrafts(enabled = true) {
  return useQuery({
    queryKey: ['ledger', 'drafts'],
    queryFn: () =>
      api<{ drafts: Draft[] }>('/drafts?status=pending').then((r) => r.drafts),
    enabled,
  })
}

function useInvalidateLedger() {
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey: ['ledger'] })
}

export function useLogin() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: { email: string; password: string }) =>
      api<{ subject_id: string }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify(input),
        skipAuthRefresh: true,
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['ledger'] }),
  })
}

export function useRegister() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: { email: string; password: string }) =>
      api<{ subject_id: string }>('/auth/register', {
        method: 'POST',
        body: JSON.stringify(input),
        skipAuthRefresh: true,
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['ledger'] }),
  })
}

export function useLogout() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () =>
      api<void>('/auth/logout', { method: 'POST', skipAuthRefresh: true }),
    onSettled: () => queryClient.clear(),
  })
}

export function useCreateMovement() {
  const invalidate = useInvalidateLedger()
  return useMutation({
    mutationFn: (input: MovementInput) =>
      api<Movement>('/movements', {
        method: 'POST',
        body: JSON.stringify(input),
      }),
    onSuccess: invalidate,
  })
}

export function useUpdateMovement() {
  const invalidate = useInvalidateLedger()
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: MovementPatch }) =>
      api<Movement>(`/movements/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      }),
    onSuccess: invalidate,
  })
}

export function useDeleteMovement() {
  const invalidate = useInvalidateLedger()
  return useMutation({
    mutationFn: (id: string) =>
      api<void>(`/movements/${id}`, { method: 'DELETE' }),
    onSuccess: invalidate,
  })
}

export function useCreateCategory() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (name: string) =>
      api<{ category: Category }>('/category', {
        method: 'POST',
        body: JSON.stringify({ name }),
      }).then((r) => r.category),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ['categories'] }),
  })
}

export function useCreateAccount() {
  const invalidate = useInvalidateLedger()
  return useMutation({
    mutationFn: (input: AccountInput) =>
      api<Account>('/accounts', {
        method: 'POST',
        body: JSON.stringify(input),
      }),
    onSuccess: invalidate,
  })
}

export function useCreateBudget() {
  const invalidate = useInvalidateLedger()
  return useMutation({
    mutationFn: (input: BudgetInput) =>
      api<Budget>('/budgets', {
        method: 'POST',
        body: JSON.stringify(input),
      }),
    onSuccess: invalidate,
  })
}

export function useUpdateBudget() {
  const invalidate = useInvalidateLedger()
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: BudgetInput }) =>
      api<Budget>(`/budgets/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(input),
      }),
    onSuccess: invalidate,
  })
}

export function useDeleteBudget() {
  const invalidate = useInvalidateLedger()
  return useMutation({
    mutationFn: (id: string) =>
      api<void>(`/budgets/${id}`, { method: 'DELETE' }),
    onSuccess: invalidate,
  })
}

export function useUpdateDraft() {
  const invalidate = useInvalidateLedger()
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: DraftPatch }) =>
      api<Draft>(`/drafts/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      }),
    onSuccess: invalidate,
  })
}

export function useConfirmDraft() {
  const invalidate = useInvalidateLedger()
  return useMutation({
    mutationFn: (id: string) =>
      api<Movement>(`/drafts/${id}/confirm`, { method: 'POST' }),
    onSuccess: invalidate,
  })
}

export function useDismissDraft() {
  const invalidate = useInvalidateLedger()
  return useMutation({
    mutationFn: (id: string) =>
      api<void>(`/drafts/${id}/dismiss`, { method: 'POST' }),
    onSuccess: invalidate,
  })
}

export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 401) return 'Tu sesión expiró. Inicia sesión de nuevo.'
    return error.message
  }
  if (error instanceof Error) return error.message
  return 'Ocurrió un error inesperado.'
}
