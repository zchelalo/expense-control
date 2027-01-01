import { useState } from 'react'
import {
  errorMessage,
  useConfirmDraft,
  useDismissDraft,
  useUpdateDraft,
} from '../../api/hooks'
import type { Account, Category, Draft } from '../../api/types'
import { dateInputToISO, formatMoney, isoToDateInput } from '../../lib/format'

interface DraftCardProps {
  draft: Draft
  accounts: Account[]
  categories: Category[]
}

export function DraftCard({ draft, accounts, categories }: DraftCardProps) {
  const [amount, setAmount] = useState(
    draft.amount != null ? String(draft.amount) : '',
  )
  const [merchant, setMerchant] = useState(draft.merchant_name ?? '')
  const [date, setDate] = useState(isoToDateInput(draft.occurred_at))
  const [accountId, setAccountId] = useState(draft.suggested_account_id ?? '')
  const [categoryId, setCategoryId] = useState(
    draft.suggested_category_id ?? '',
  )
  const [error, setError] = useState('')
  const update = useUpdateDraft()
  const confirm = useConfirmDraft()
  const dismiss = useDismissDraft()
  const busy = update.isPending || confirm.isPending || dismiss.isPending

  const onConfirm = async () => {
    setError('')
    const numeric = Number(amount)
    if (!Number.isFinite(numeric) || numeric <= 0) {
      setError('Completa el monto antes de confirmar.')
      return
    }
    try {
      await update.mutateAsync({
        id: draft.id,
        patch: {
          amount: numeric,
          merchant_name: merchant.trim(),
          occurred_at: dateInputToISO(date),
          suggested_account_id: accountId,
          suggested_category_id: categoryId,
        },
      })
      await confirm.mutateAsync(draft.id)
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  const onDismiss = async () => {
    if (!window.confirm('¿Descartar este borrador?')) return
    try {
      await dismiss.mutateAsync(draft.id)
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  return (
    <article className='draft-card'>
      <header className='draft-head'>
        <div>
          <p className='eyebrow'>
            {draft.bank_key ? draft.bank_key.toUpperCase() : 'Borrador'} ·{' '}
            {draft.parse_confidence === 'high'
              ? 'Lectura completa'
              : draft.parse_confidence === 'partial'
                ? 'Faltan datos'
                : 'Captura manual'}
          </p>
          <h2>
            {draft.merchant_name || 'Cargo detectado'}
            {draft.amount != null ? ` · ${formatMoney(draft.amount)}` : ''}
          </h2>
        </div>
        <span className='status-badge warning'>Pendiente</span>
      </header>
      <p className='muted small'>
        Detectado el {new Date(draft.occurred_at).toLocaleString('es-MX')}. Nada
        afecta tus saldos ni presupuestos hasta que confirmes.
      </p>
      <div className='draft-form'>
        <label className='field'>
          Monto
          <input
            type='number'
            inputMode='decimal'
            min='0.01'
            step='0.01'
            placeholder='0.00'
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
          />
        </label>
        <label className='field'>
          Comercio / descripción
          <input
            type='text'
            value={merchant}
            onChange={(event) => setMerchant(event.target.value)}
          />
        </label>
        <label className='field'>
          Cuenta
          <select
            value={accountId}
            onChange={(event) => setAccountId(event.target.value)}
          >
            <option value=''>Sin cuenta</option>
            {accounts.map((account) => (
              <option key={account.id} value={account.id}>
                {account.name}
              </option>
            ))}
          </select>
        </label>
        <label className='field'>
          Categoría
          <select
            value={categoryId}
            onChange={(event) => setCategoryId(event.target.value)}
          >
            <option value=''>Sin categoría</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
        </label>
        <label className='field'>
          Fecha
          <input
            type='date'
            value={date}
            onChange={(event) => setDate(event.target.value)}
          />
        </label>
      </div>
      {error ? (
        <p className='error-text' role='alert'>
          {error}
        </p>
      ) : null}
      <div className='row-actions'>
        <button
          type='button'
          className='primary-button'
          onClick={() => void onConfirm()}
          disabled={busy}
        >
          {busy ? 'Procesando…' : 'Guardar y confirmar gasto'}
        </button>
        <button
          type='button'
          className='ghost-button danger'
          onClick={() => void onDismiss()}
          disabled={busy}
        >
          Descartar
        </button>
      </div>
    </article>
  )
}
