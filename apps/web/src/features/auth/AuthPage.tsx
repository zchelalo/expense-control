import { type FormEvent, useState } from 'react'
import { errorMessage, useLogin, useRegister } from '../../api/hooks'

export function AuthPage() {
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const login = useLogin()
  const register = useRegister()
  const mutation = mode === 'login' ? login : register

  const onSubmit = (event: FormEvent) => {
    event.preventDefault()
    mutation.mutate({ email, password })
  }

  return (
    <main className='auth-page'>
      <section className='auth-card'>
        <p className='eyebrow'>Expense Control</p>
        <h1>Gastos claros, sin burocracia.</h1>
        <p className='muted'>
          Registra un gasto en segundos. No bloqueamos compras por saldo ni por
          presupuesto: primero registra, después concilia.
        </p>
        <div className='segmented' role='tablist' aria-label='Acceso'>
          <button
            type='button'
            role='tab'
            aria-selected={mode === 'login'}
            className={mode === 'login' ? 'active' : ''}
            onClick={() => setMode('login')}
          >
            Entrar
          </button>
          <button
            type='button'
            role='tab'
            aria-selected={mode === 'register'}
            className={mode === 'register' ? 'active' : ''}
            onClick={() => setMode('register')}
          >
            Crear cuenta
          </button>
        </div>
        <form className='stack' onSubmit={onSubmit}>
          <label className='field'>
            Correo
            <input
              type='email'
              autoComplete='email'
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
          </label>
          <label className='field'>
            Contraseña
            <input
              type='password'
              autoComplete={
                mode === 'login' ? 'current-password' : 'new-password'
              }
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />
          </label>
          {mutation.isError ? (
            <p className='error-text' role='alert'>
              {errorMessage(mutation.error)}
            </p>
          ) : null}
          <button
            type='submit'
            className='primary-button'
            disabled={mutation.isPending}
          >
            {mutation.isPending
              ? 'Procesando…'
              : mode === 'login'
                ? 'Entrar'
                : 'Crear cuenta'}
          </button>
        </form>
      </section>
    </main>
  )
}
