import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  errorMessage,
  useAccounts,
  useCategories,
  useDeleteMovement,
  useMovements,
} from '../../api/hooks'
import type { Movement } from '../../api/types'
import { Modal } from '../../components/Modal'
import {
  dateOnlyToRangeISO,
  formatDateTime,
  formatMoney,
} from '../../lib/format'
import { MovementForm } from './MovementForm'

export function MovementsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const accountId = searchParams.get('account_id') ?? ''
  const categoryId = searchParams.get('category_id') ?? ''
  const from = searchParams.get('from') ?? ''
  const to = searchParams.get('to') ?? ''

  const accounts = useAccounts()
  const categories = useCategories()
  const movements = useMovements({
    accountId: accountId || undefined,
    categoryId: categoryId || undefined,
    from: dateOnlyToRangeISO(from, false) || undefined,
    to: dateOnlyToRangeISO(to, true) || undefined,
  })
  const deleteMovement = useDeleteMovement()
  const [modal, setModal] = useState<'create' | Movement | null>(null)

  const updateFilter = (key: string, value: string) => {
    const next = new URLSearchParams(searchParams)
    if (value) next.set(key, value)
    else next.delete(key)
    setSearchParams(next, { replace: true })
  }

  const clearFilters = () => setSearchParams({}, { replace: true })
  const hasFilters = Boolean(accountId || categoryId || from || to)

  const totals = useMemo(() => {
    const items = movements.data ?? []
    let expense = 0
    let income = 0
    for (const item of items) {
      if (item.category_is_system) continue
      if (item.movement_type_key === 'expense') expense += item.amount
      else if (item.account_kind !== 'credit_card') income += item.amount
    }
    return { expense, income, count: items.length }
  }, [movements.data])

  const onDelete = async (movement: Movement) => {
    if (
      !window.confirm(
        `¿Eliminar ${formatMoney(movement.amount)} de ${movement.category_name}?`,
      )
    ) {
      return
    }
    try {
      await deleteMovement.mutateAsync(movement.id)
    } catch (error) {
      window.alert(errorMessage(error))
    }
  }

  return (
    <>
      <div className='page-heading'>
        <div>
          <p className='eyebrow'>Gastos e ingresos</p>
          <h1>Movimientos</h1>
          <p className='muted'>
            Registra primero; concilia después. Ningún gasto se bloquea por
            saldo o presupuesto.
          </p>
        </div>
        <button
          type='button'
          className='primary-button'
          onClick={() => setModal('create')}
        >
          + Nuevo gasto
        </button>
      </div>

      <section className='summary-grid' aria-label='Resumen de movimientos'>
        <article className='summary-card'>
          <span>Gastos</span>
          <strong>{formatMoney(totals.expense)}</strong>
        </article>
        <article className='summary-card'>
          <span>Ingresos</span>
          <strong>{formatMoney(totals.income)}</strong>
        </article>
        <article className='summary-card'>
          <span>Balance del filtro</span>
          <strong>{formatMoney(totals.income - totals.expense)}</strong>
        </article>
      </section>

      <section className='toolbar' aria-label='Filtros de movimientos'>
        <label className='field compact'>
          Cuenta
          <select
            value={accountId}
            onChange={(event) => updateFilter('account_id', event.target.value)}
          >
            <option value=''>Todas</option>
            {(accounts.data ?? []).map((account) => (
              <option key={account.id} value={account.id}>
                {account.name}
              </option>
            ))}
          </select>
        </label>
        <label className='field compact'>
          Categoría
          <select
            value={categoryId}
            onChange={(event) =>
              updateFilter('category_id', event.target.value)
            }
          >
            <option value=''>Todas</option>
            {(categories.data ?? []).map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
        </label>
        <label className='field compact'>
          Desde
          <input
            type='date'
            value={from}
            onChange={(event) => updateFilter('from', event.target.value)}
          />
        </label>
        <label className='field compact'>
          Hasta
          <input
            type='date'
            value={to}
            onChange={(event) => updateFilter('to', event.target.value)}
          />
        </label>
        {hasFilters ? (
          <button
            type='button'
            className='ghost-button toolbar-clear'
            onClick={clearFilters}
          >
            Limpiar filtros
          </button>
        ) : null}
      </section>

      {movements.isLoading ? (
        <p className='state-box'>Cargando movimientos…</p>
      ) : null}
      {movements.isError ? (
        <div className='state-box error-text' role='alert'>
          {errorMessage(movements.error)}
        </div>
      ) : null}
      {movements.isSuccess && movements.data.length === 0 ? (
        <div className='state-box empty'>
          <h2>Aún no hay movimientos aquí</h2>
          <p className='muted'>
            {hasFilters
              ? 'Prueba quitando filtros o registra un gasto nuevo.'
              : 'Registra tu primer gasto: solo necesitas el monto.'}
          </p>
          <button
            type='button'
            className='secondary-button'
            onClick={() => setModal('create')}
          >
            Registrar gasto
          </button>
        </div>
      ) : null}

      {movements.isSuccess && movements.data.length > 0 ? (
        <ul className='movement-list'>
          {movements.data.map((movement) => (
            <li key={movement.id} className='movement-row'>
              <div className='movement-main'>
                <div className='movement-title'>
                  <strong>
                    {movement.description || movement.category_name}
                  </strong>
                  <span
                    className={`amount ${movement.movement_type_key === 'expense' ? 'expense' : 'income'}`}
                  >
                    {movement.movement_type_key === 'expense' ? '−' : '+'}
                    {formatMoney(movement.amount)}
                  </span>
                </div>
                <div className='movement-meta'>
                  <span>{movement.category_name}</span>
                  <span>{movement.account_name ?? 'Sin cuenta'}</span>
                  <span>{formatDateTime(movement.occurred_at)}</span>
                </div>
              </div>
              <div className='row-actions'>
                <button
                  type='button'
                  className='ghost-button small'
                  onClick={() => setModal(movement)}
                >
                  Editar
                </button>
                <button
                  type='button'
                  className='ghost-button small danger'
                  onClick={() => void onDelete(movement)}
                  disabled={deleteMovement.isPending}
                >
                  Eliminar
                </button>
              </div>
            </li>
          ))}
        </ul>
      ) : null}

      {modal ? (
        <Modal
          title={modal === 'create' ? 'Nuevo gasto' : 'Editar movimiento'}
          onClose={() => setModal(null)}
        >
          <MovementForm
            accounts={accounts.data ?? []}
            categories={categories.data ?? []}
            initial={modal === 'create' ? undefined : modal}
            onDone={() => setModal(null)}
          />
        </Modal>
      ) : null}
    </>
  )
}
