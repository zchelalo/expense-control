import { type FormEvent, useState } from 'react'
import {
  errorMessage,
  useCreateCategory,
  useCreateMovement,
  useUpdateMovement,
} from '../../api/hooks'
import type { Account, Category, Movement } from '../../api/types'
import { dateInputToISO, isoToDateInput, todayInput } from '../../lib/format'

interface MovementFormProps {
  accounts: Account[]
  categories: Category[]
  initial?: Movement
  onDone: () => void
}

export function MovementForm({
  accounts,
  categories,
  initial,
  onDone,
}: MovementFormProps) {
  const editing = Boolean(initial)
  const [amount, setAmount] = useState(initial ? String(initial.amount) : '')
  const [type, setType] = useState<'expense' | 'income'>(
    initial?.movement_type_key ?? 'expense',
  )
  const [accountId, setAccountId] = useState(
    initial
      ? (initial.account_id ?? '')
      : (localStorage.getItem('ec:last-account') ?? ''),
  )
  const [categoryId, setCategoryId] = useState(
    initial
      ? initial.category_id
      : (localStorage.getItem('ec:last-category') ?? ''),
  )
  const [description, setDescription] = useState(initial?.description ?? '')
  const [date, setDate] = useState(
    initial ? isoToDateInput(initial.occurred_at) : todayInput(),
  )
  const [creatingCategory, setCreatingCategory] = useState(false)
  const [newCategory, setNewCategory] = useState('')
  const createMovement = useCreateMovement()
  const updateMovement = useUpdateMovement()
  const createCategory = useCreateCategory()
  const mutation = editing ? updateMovement : createMovement
  const [localError, setLocalError] = useState('')

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setLocalError('')
    const numericAmount = Number(amount)
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setLocalError('Ingresa un monto mayor a cero.')
      return
    }
    const occurredAt = dateInputToISO(date)
    try {
      if (initial) {
        await updateMovement.mutateAsync({
          id: initial.id,
          patch: {
            amount: numericAmount,
            account_id: accountId,
            category_id: categoryId,
            description: description.trim(),
            occurred_at: occurredAt,
          },
        })
      } else {
        await createMovement.mutateAsync({
          amount: numericAmount,
          type,
          account_id: accountId || null,
          category_id: categoryId || null,
          description: description.trim(),
          occurred_at: occurredAt,
        })
        localStorage.setItem('ec:last-account', accountId)
        localStorage.setItem('ec:last-category', categoryId)
      }
      onDone()
    } catch (error) {
      setLocalError(errorMessage(error))
    }
  }

  const addCategory = async () => {
    const name = newCategory.trim()
    if (!name) return
    setLocalError('')
    try {
      const created = await createCategory.mutateAsync(name)
      setCategoryId(created.id)
      setNewCategory('')
      setCreatingCategory(false)
    } catch (error) {
      setLocalError(errorMessage(error))
    }
  }

  return (
    <form className='movement-form stack' onSubmit={onSubmit}>
      <label className='amount-field'>
        <span>Monto</span>
        <div className='amount-input-wrap'>
          <span aria-hidden='true'>$</span>
          <input
            // biome-ignore lint/a11y/noAutofocus: the amount is the primary action
            autoFocus
            type='number'
            inputMode='decimal'
            step='0.01'
            min='0'
            placeholder='0.00'
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
            required
          />
        </div>
      </label>

      {editing ? (
        <p className='muted small'>
          {type === 'expense' ? 'Gasto' : 'Ingreso'} · edita los datos del
          registro
        </p>
      ) : (
        <div
          className='segmented'
          role='tablist'
          aria-label='Tipo de movimiento'
        >
          <button
            type='button'
            role='tab'
            aria-selected={type === 'expense'}
            className={type === 'expense' ? 'active' : ''}
            onClick={() => setType('expense')}
          >
            Gasto
          </button>
          <button
            type='button'
            role='tab'
            aria-selected={type === 'income'}
            className={type === 'income' ? 'active' : ''}
            onClick={() => setType('income')}
          >
            Ingreso
          </button>
        </div>
      )}

      <fieldset className='field chip-fieldset'>
        <legend className='field-label'>Categoría</legend>
        <div className='chip-row'>
          <button
            type='button'
            className={`chip ${categoryId === '' ? 'selected' : ''}`}
            onClick={() => setCategoryId('')}
          >
            Sin categoría
          </button>
          {categories.map((category) => (
            <button
              key={category.id}
              type='button'
              className={`chip ${categoryId === category.id ? 'selected' : ''}`}
              onClick={() => setCategoryId(category.id)}
            >
              {category.name}
            </button>
          ))}
          <button
            type='button'
            className='chip chip-add'
            onClick={() => setCreatingCategory((value) => !value)}
          >
            + Nueva
          </button>
        </div>
        {creatingCategory ? (
          <div className='inline-create'>
            <input
              aria-label='Nombre de nueva categoría'
              placeholder='Ej. Café'
              value={newCategory}
              onChange={(event) => setNewCategory(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault()
                  void addCategory()
                }
              }}
            />
            <button
              type='button'
              className='secondary-button'
              onClick={() => void addCategory()}
              disabled={createCategory.isPending}
            >
              Agregar
            </button>
          </div>
        ) : null}
      </fieldset>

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

      <details className='details-block' open={editing}>
        <summary>Más detalles (opcional)</summary>
        <div className='stack'>
          <label className='field'>
            Descripción o comercio
            <input
              type='text'
              maxLength={500}
              placeholder='Ej. Cena, super, transporte'
              value={description}
              onChange={(event) => setDescription(event.target.value)}
            />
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
      </details>

      {localError ? (
        <p className='error-text' role='alert'>
          {localError}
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
            ? 'Guardar cambios'
            : type === 'expense'
              ? 'Guardar gasto'
              : 'Guardar ingreso'}
      </button>
    </form>
  )
}
