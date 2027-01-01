import { type FormEvent, useState } from 'react'
import { errorMessage, useCreateBudget, useUpdateBudget } from '../../api/hooks'
import type { Account, Budget, BudgetInput, Category } from '../../api/types'
import { localTimezone } from '../../lib/format'

interface BudgetFormProps {
  accounts: Account[]
  categories: Category[]
  initial?: Budget
  onDone: () => void
}

function monthBounds() {
  const now = new Date()
  const first = new Date(now.getFullYear(), now.getMonth(), 1)
  const last = new Date(now.getFullYear(), now.getMonth() + 1, 0)
  const fmt = (date: Date) =>
    `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
  return { first: fmt(first), last: fmt(last) }
}

export function BudgetForm({
  accounts,
  categories,
  initial,
  onDone,
}: BudgetFormProps) {
  const bounds = monthBounds()
  const [name, setName] = useState(initial?.name ?? '')
  const [amountLimit, setAmountLimit] = useState(
    initial ? String(initial.amount_limit) : '',
  )
  const [startsOn, setStartsOn] = useState(initial?.starts_on ?? bounds.first)
  const [endsOn, setEndsOn] = useState(initial?.ends_on ?? bounds.last)
  const [accountId, setAccountId] = useState(initial?.account_id ?? '')
  const [categoryId, setCategoryId] = useState(initial?.category_id ?? '')
  const create = useCreateBudget()
  const update = useUpdateBudget()
  const mutation = initial ? update : create
  const [error, setError] = useState('')

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setError('')
    const limit = Number(amountLimit)
    if (!Number.isFinite(limit) || limit <= 0) {
      setError('El límite debe ser mayor a cero.')
      return
    }
    if (!name.trim()) {
      setError('Ponle un nombre al presupuesto.')
      return
    }
    const input: BudgetInput = {
      name: name.trim(),
      amount_limit: limit,
      starts_on: startsOn,
      ends_on: endsOn,
      timezone: initial?.timezone || localTimezone(),
      account_id: accountId || null,
      category_id: categoryId || null,
    }
    try {
      if (initial) {
        await update.mutateAsync({ id: initial.id, input })
      } else {
        await create.mutateAsync(input)
      }
      onDone()
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  return (
    <form className='stack' onSubmit={onSubmit}>
      <label className='field'>
        Nombre
        <input
          // biome-ignore lint/a11y/noAutofocus: name is the first field
          autoFocus
          required
          maxLength={80}
          placeholder='Ej. Despensa de octubre'
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
      </label>
      <div className='two-columns'>
        <label className='field'>
          Límite
          <input
            type='number'
            inputMode='decimal'
            min='0.01'
            step='0.01'
            required
            placeholder='5000.00'
            value={amountLimit}
            onChange={(event) => setAmountLimit(event.target.value)}
          />
        </label>
        <label className='field'>
          Filtro de cuenta (opcional)
          <select
            value={accountId}
            onChange={(event) => setAccountId(event.target.value)}
          >
            <option value=''>Todas las cuentas</option>
            {accounts.map((account) => (
              <option key={account.id} value={account.id}>
                {account.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className='two-columns'>
        <label className='field'>
          Desde
          <input
            type='date'
            required
            value={startsOn}
            onChange={(event) => setStartsOn(event.target.value)}
          />
        </label>
        <label className='field'>
          Hasta
          <input
            type='date'
            required
            value={endsOn}
            onChange={(event) => setEndsOn(event.target.value)}
          />
        </label>
      </div>
      <label className='field'>
        Filtro de categoría (opcional)
        <select
          value={categoryId}
          onChange={(event) => setCategoryId(event.target.value)}
        >
          <option value=''>Todas las categorías</option>
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
        </select>
      </label>
      <p className='muted small'>
        Los gastos sin cuenta o sin categoría cuentan en presupuestos generales,
        pero no en filtros específicos. Superar el límite solo avisa; nunca
        bloquea gastos.
      </p>
      {error ? (
        <p className='error-text' role='alert'>
          {error}
        </p>
      ) : null}
      <button
        type='submit'
        className='primary-button'
        disabled={mutation.isPending}
      >
        {mutation.isPending
          ? 'Guardando…'
          : initial
            ? 'Guardar presupuesto'
            : 'Crear presupuesto'}
      </button>
    </form>
  )
}
