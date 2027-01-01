import { NavLink, Outlet } from 'react-router-dom'
import { useDrafts, useLogout } from '../api/hooks'

export function Shell() {
  const logout = useLogout()
  const drafts = useDrafts()
  const pendingDrafts = drafts.data?.length ?? 0

  const onLogout = async () => {
    await logout.mutateAsync()
    window.location.reload()
  }

  return (
    <div className='app-shell'>
      <header className='topbar'>
        <a className='brand' href='/app/' aria-label='Expense Control inicio'>
          <span className='brand-mark' aria-hidden='true'>
            $
          </span>
          Expense Control
        </a>
        <nav className='main-nav' aria-label='Navegación principal'>
          <NavLink to='/movements'>Movimientos</NavLink>
          <NavLink to='/budgets'>Presupuestos</NavLink>
          <NavLink to='/accounts'>Cuentas</NavLink>
          <NavLink to='/drafts'>
            Borradores
            {pendingDrafts > 0 ? (
              <span className='nav-count'>{pendingDrafts}</span>
            ) : null}
          </NavLink>
        </nav>
        <button
          type='button'
          className='ghost-button'
          onClick={onLogout}
          disabled={logout.isPending}
        >
          Salir
        </button>
      </header>
      <main className='page'>
        <Outlet />
      </main>
    </div>
  )
}
