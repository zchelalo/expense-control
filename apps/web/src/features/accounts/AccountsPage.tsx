import { useState } from 'react'
import { errorMessage, useAccounts } from '../../api/hooks'
import type { Account } from '../../api/types'
import { Modal } from '../../components/Modal'
import { accountKindLabel, formatMoney } from '../../lib/format'
import { AccountForm } from './AccountForm'

function AccountCard({ account }: { account: Account }) {
  const isCredit = account.kind === 'credit_card'
  const debt = isCredit ? Math.max(0, -account.balance) : 0
  const creditAvailable =
    isCredit && account.credit_limit != null
      ? account.credit_limit - debt
      : null

  return (
    <article className='account-card'>
      <header>
        <div>
          <h2>{account.name}</h2>
          <p className='muted small'>
            {accountKindLabel(account.kind)}
            {account.institution_key ? ` · ${account.institution_key}` : ''}
            {account.last_four ? ` · •••• ${account.last_four}` : ''}
          </p>
        </div>
        {isCredit ? (
          <span
            className={`status-badge ${account.balance < 0 ? 'warning' : 'ok'}`}
          >
            {account.balance < 0 ? 'Deuda' : 'Sin deuda'}
          </span>
        ) : account.balance < 0 ? (
          <span className='status-badge warning'>Por conciliar</span>
        ) : null}
      </header>
      {account.kind === 'tracking_only' ? (
        <p className='account-balance muted'>Sin saldo rastreado</p>
      ) : isCredit ? (
        <>
          <p className='account-balance'>{formatMoney(debt)}</p>
          <p className='muted small'>
            {account.balance > 0
              ? `${formatMoney(account.balance)} a favor`
              : 'Deuda actual'}
            {account.credit_limit != null
              ? ` · Límite ${formatMoney(account.credit_limit)}`
              : ''}
          </p>
          {creditAvailable != null ? (
            <p className='muted small'>
              {creditAvailable >= 0
                ? `${formatMoney(creditAvailable)} disponibles`
                : `${formatMoney(Math.abs(creditAvailable))} por encima del límite`}
            </p>
          ) : null}
        </>
      ) : (
        <>
          <p className='account-balance'>{formatMoney(account.balance)}</p>
          <p className='muted small'>
            {account.balance < 0
              ? 'Saldo negativo: registra el ingreso faltante cuando puedas.'
              : 'Saldo actual'}
          </p>
        </>
      )}
    </article>
  )
}

export function AccountsPage() {
  const accounts = useAccounts()
  const [open, setOpen] = useState(false)

  return (
    <>
      <div className='page-heading'>
        <div>
          <p className='eyebrow'>Dinero disponible</p>
          <h1>Cuentas</h1>
          <p className='muted'>
            Débito, crédito o solo seguimiento. Registrar un gasto no depende de
            que haya saldo suficiente.
          </p>
        </div>
        <button
          type='button'
          className='primary-button'
          onClick={() => setOpen(true)}
        >
          + Nueva cuenta
        </button>
      </div>

      {accounts.isLoading ? (
        <p className='state-box'>Cargando cuentas…</p>
      ) : null}
      {accounts.isError ? (
        <div className='state-box error-text' role='alert'>
          {errorMessage(accounts.error)}
        </div>
      ) : null}
      {accounts.isSuccess && accounts.data.length === 0 ? (
        <div className='state-box empty'>
          <h2>Sin cuentas todavía</h2>
          <p className='muted'>
            Puedes crear una cuenta sin saldo inicial, o registrar gastos sin
            cuenta desde el inicio.
          </p>
          <button
            type='button'
            className='secondary-button'
            onClick={() => setOpen(true)}
          >
            Crear cuenta
          </button>
        </div>
      ) : null}

      <div className='account-grid'>
        {(accounts.data ?? []).map((account) => (
          <AccountCard key={account.id} account={account} />
        ))}
      </div>

      {open ? (
        <Modal title='Nueva cuenta' onClose={() => setOpen(false)}>
          <AccountForm onDone={() => setOpen(false)} />
        </Modal>
      ) : null}
    </>
  )
}
