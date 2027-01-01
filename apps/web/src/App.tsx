import { Navigate, Route, Routes } from 'react-router-dom'
import { ApiError } from './api/client'
import { useSession } from './api/hooks'
import { Shell } from './components/Shell'
import { AccountsPage } from './features/accounts/AccountsPage'
import { AuthPage } from './features/auth/AuthPage'
import { BudgetsPage } from './features/budgets/BudgetsPage'
import { DraftsPage } from './features/drafts/DraftsPage'
import { MovementsPage } from './features/movements/MovementsPage'

export function App() {
  const session = useSession()

  if (session.isLoading) {
    return (
      <div className='state-box full-screen'>Cargando Expense Control…</div>
    )
  }

  if (session.isError || !session.data) {
    if (
      session.isError &&
      !(session.error instanceof ApiError && session.error.status === 401)
    ) {
      return (
        <main className='auth-page'>
          <section className='auth-card'>
            <h1>No pudimos conectar con el servidor</h1>
            <p className='muted'>{session.error.message}</p>
            <button
              type='button'
              className='primary-button'
              onClick={() => session.refetch()}
            >
              Reintentar
            </button>
          </section>
        </main>
      )
    }
    return <AuthPage />
  }

  return (
    <Routes>
      <Route element={<Shell />}>
        <Route index element={<Navigate to='/movements' replace />} />
        <Route path='movements' element={<MovementsPage />} />
        <Route path='budgets' element={<BudgetsPage />} />
        <Route path='accounts' element={<AccountsPage />} />
        <Route path='drafts' element={<DraftsPage />} />
        <Route path='*' element={<Navigate to='/movements' replace />} />
      </Route>
    </Routes>
  )
}
