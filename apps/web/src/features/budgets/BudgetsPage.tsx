import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  errorMessage,
  useAccounts,
  useBudgets,
  useCategories,
  useDeleteBudget,
} from '../../api/hooks'
import type { Budget } from '../../api/types'
import { Modal } from '../../components/Modal'
import { budgetStatusLabel, formatMoney } from '../../lib/format'
import { BudgetForm } from './BudgetForm'

function budgetLink(budget: Budget): string {
  const params = new URLSearchParams()
  params.set('from', budget.starts_on)
  params.set('to', budget.ends_on)
  if (budget.account_id) params.set('account_id', budget.account_id)
  if (budget.category_id) params.set('category_id', budget.category_id)
  return `/movements?${params.toString()}`
}

export function BudgetsPage() {
  const budgets = useBudgets()
  const accounts = useAccounts()
  const categories = useCategories()
  const deleteBudget = useDeleteBudget()
  const [modal, setModal] = useState<'create' | Budget | null>(null)

  const onDelete = async (budget: Budget) => {
    if (!window.confirm(`¿Eliminar el presupuesto "${budget.name}"?`)) return
    try {
      await deleteBudget.mutateAsync(budget.id)
    } catch (error) {
      window.alert(errorMessage(error))
    }
  }

  return (
    <>
      <div className='page-heading'>
        <div>
          <p className='eyebrow'>Planificación flexible</p>
          <h1>Presupuestos</h1>
          <p className='muted'>
            Rangos personalizados, por cuenta o categoría. Cruzar el límite es
            una señal, no una barrera.
          </p>
        </div>
        <button
          type='button'
          className='primary-button'
          onClick={() => setModal('create')}
        >
          + Nuevo presupuesto
        </button>
      </div>

      {budgets.isLoading ? (
        <p className='state-box'>Cargando presupuestos…</p>
      ) : null}
      {budgets.isError ? (
        <div className='state-box error-text' role='alert'>
          {errorMessage(budgets.error)}
        </div>
      ) : null}
      {budgets.isSuccess && budgets.data.length === 0 ? (
        <div className='state-box empty'>
          <h2>Sin presupuestos todavía</h2>
          <p className='muted'>
            Crea un límite con tus propias fechas, por ejemplo una quincena o un
            viaje.
          </p>
          <button
            type='button'
            className='secondary-button'
            onClick={() => setModal('create')}
          >
            Crear presupuesto
          </button>
        </div>
      ) : null}

      <div className='budget-grid'>
        {(budgets.data ?? []).map((budget) => (
          <article key={budget.id} className='budget-card'>
            <header className='budget-head'>
              <div>
                <h2>{budget.name}</h2>
                <p className='muted small'>
                  {budget.starts_on} → {budget.ends_on}
                  {budget.account_name ? ` · ${budget.account_name}` : ''}
                  {budget.category_name ? ` · ${budget.category_name}` : ''}
                </p>
              </div>
              <span className={`status-badge ${budget.status}`}>
                {budgetStatusLabel(budget.status)}
              </span>
            </header>
            <div className='budget-numbers'>
              <strong>{formatMoney(budget.spent_amount)}</strong>
              <span className='muted'>
                de {formatMoney(budget.amount_limit)}
              </span>
            </div>
            <div
              className='progress-track'
              role='progressbar'
              aria-label={`Uso de ${budget.name}`}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.min(100, budget.percentage_used)}
            >
              <div
                className={`progress-fill ${budget.status}`}
                style={{ width: `${Math.min(100, budget.percentage_used)}%` }}
              />
            </div>
            <div className='budget-foot'>
              <span className='muted small'>
                {budget.percentage_used.toFixed(0)}% usado ·{' '}
                {budget.remaining_amount >= 0
                  ? `${formatMoney(budget.remaining_amount)} disponibles`
                  : `${formatMoney(Math.abs(budget.remaining_amount))} sobre el límite`}
              </span>
              <div className='row-actions'>
                <Link className='text-link' to={budgetLink(budget)}>
                  Ver gastos
                </Link>
                <button
                  type='button'
                  className='ghost-button small'
                  onClick={() => setModal(budget)}
                >
                  Editar
                </button>
                <button
                  type='button'
                  className='ghost-button small danger'
                  onClick={() => void onDelete(budget)}
                >
                  Eliminar
                </button>
              </div>
            </div>
          </article>
        ))}
      </div>

      {modal ? (
        <Modal
          title={
            modal === 'create' ? 'Nuevo presupuesto' : 'Editar presupuesto'
          }
          onClose={() => setModal(null)}
        >
          <BudgetForm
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
