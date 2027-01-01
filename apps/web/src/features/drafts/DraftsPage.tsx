import {
  errorMessage,
  useAccounts,
  useCategories,
  useDrafts,
} from '../../api/hooks'
import { DraftCard } from './DraftCard'

export function DraftsPage() {
  const drafts = useDrafts()
  const accounts = useAccounts()
  const categories = useCategories()

  return (
    <>
      <div className='page-heading'>
        <div>
          <p className='eyebrow'>Captura desde el teléfono</p>
          <h1>Borradores</h1>
          <p className='muted'>
            Cargos detectados en notificaciones bancarias. Revisa, completa y
            confirma: solo entonces se convierten en gastos.
          </p>
        </div>
      </div>

      {drafts.isLoading ? (
        <p className='state-box'>Cargando borradores…</p>
      ) : null}
      {drafts.isError ? (
        <div className='state-box error-text' role='alert'>
          {errorMessage(drafts.error)}
        </div>
      ) : null}
      {drafts.isSuccess && drafts.data.length === 0 ? (
        <div className='state-box empty'>
          <h2>Nada pendiente por revisar</h2>
          <p className='muted'>
            Cuando la app móvil detecte un cargo con tu permiso, aparecerá aquí
            como borrador. También puedes registrarlo manualmente desde
            Movimientos.
          </p>
        </div>
      ) : null}

      <div className='draft-list'>
        {(drafts.data ?? []).map((draft) => (
          <DraftCard
            key={draft.id}
            draft={draft}
            accounts={accounts.data ?? []}
            categories={categories.data ?? []}
          />
        ))}
      </div>
    </>
  )
}
