import { type FormEvent, useState } from 'react'
import { errorMessage, useCreateAccount } from '../../api/hooks'
import type { AccountInput, AccountKind } from '../../api/types'

interface AccountFormProps {
  onDone: () => void
}

const INSTITUTIONS = [
  { value: '', label: 'Sin banco / efectivo' },
  { value: 'banamex', label: 'Banamex' },
  { value: 'nu', label: 'Nu' },
  { value: 'rappicard', label: 'Rappicard' },
]

export function AccountForm({ onDone }: AccountFormProps) {
  const [name, setName] = useState('')
  const [kind, setKind] = useState<AccountKind>('debit_cash')
  const [balance, setBalance] = useState('')
  const [creditLimit, setCreditLimit] = useState('')
  const [institution, setInstitution] = useState('')
  const [lastFour, setLastFour] = useState('')
  const create = useCreateAccount()
  const [error, setError] = useState('')

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setError('')
    if (!name.trim()) {
      setError('Ponle un nombre a la cuenta.')
      return
    }
    if (lastFour && !/^\d{4}$/.test(lastFour)) {
      setError('La terminación debe tener 4 dígitos.')
      return
    }
    const rawBalance = Number(balance || 0)
    if (!Number.isFinite(rawBalance)) {
      setError('El monto no es válido.')
      return
    }
    const input: AccountInput = {
      name: name.trim(),
      kind,
      balance:
        kind === 'tracking_only'
          ? 0
          : kind === 'credit_card'
            ? -rawBalance
            : rawBalance,
      credit_limit:
        kind === 'credit_card' && creditLimit ? Number(creditLimit) : null,
      institution_key: institution || null,
      last_four: lastFour || null,
    }
    try {
      await create.mutateAsync(input)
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
          maxLength={50}
          placeholder='Ej. Débito Banamex'
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
      </label>
      <label className='field'>
        Tipo de cuenta
        <select
          value={kind}
          onChange={(event) => setKind(event.target.value as AccountKind)}
        >
          <option value='debit_cash'>Débito / efectivo</option>
          <option value='credit_card'>Tarjeta de crédito</option>
          <option value='tracking_only'>Solo seguimiento (sin saldo)</option>
        </select>
      </label>
      {kind !== 'tracking_only' ? (
        <label className='field'>
          {kind === 'credit_card' ? 'Deuda actual' : 'Saldo actual'}
          <input
            type='number'
            inputMode='decimal'
            step='0.01'
            placeholder='0.00'
            value={balance}
            onChange={(event) => setBalance(event.target.value)}
          />
        </label>
      ) : null}
      {kind === 'credit_card' ? (
        <label className='field'>
          Límite de crédito (opcional)
          <input
            type='number'
            inputMode='decimal'
            min='0'
            step='0.01'
            placeholder='Ej. 30000'
            value={creditLimit}
            onChange={(event) => setCreditLimit(event.target.value)}
          />
        </label>
      ) : null}
      <div className='two-columns'>
        <label className='field'>
          Banco (opcional)
          <select
            value={institution}
            onChange={(event) => setInstitution(event.target.value)}
          >
            {INSTITUTIONS.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
        <label className='field'>
          Terminación (opcional)
          <input
            type='text'
            inputMode='numeric'
            maxLength={4}
            placeholder='1234'
            value={lastFour}
            onChange={(event) =>
              setLastFour(event.target.value.replace(/\D/g, ''))
            }
          />
        </label>
      </div>
      <p className='muted small'>
        Ya no pedimos un saldo inicial obligatorio ni creamos ingresos
        artificiales. Puedes registrar gastos aunque la cuenta quede en
        negativo: se marcará como “Por conciliar”.
      </p>
      {error ? (
        <p className='error-text' role='alert'>
          {error}
        </p>
      ) : null}
      <button
        type='submit'
        className='primary-button'
        disabled={create.isPending}
      >
        {create.isPending ? 'Creando…' : 'Crear cuenta'}
      </button>
    </form>
  )
}
