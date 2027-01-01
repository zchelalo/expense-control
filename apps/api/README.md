# Expense Control API

API Go modular en `apps/api`. Conserva los endpoints históricos (`/api/v1/account`,
`/movement`, `/category`, `/movement-type`, `/auth`) y añade la superficie usada
por la SPA y la app móvil:

- `GET/POST /api/v1/accounts`
- `GET/POST /api/v1/movements`, `GET/PATCH/DELETE /api/v1/movements/{id}`
- `GET/POST /api/v1/budgets`, `GET/PATCH/DELETE /api/v1/budgets/{id}`
- `GET /api/v1/drafts`, `POST /api/v1/drafts`, `POST /api/v1/drafts/batch`,
  `PATCH /api/v1/drafts/{id}`, `POST /api/v1/drafts/{id}/confirm`,
  `POST /api/v1/drafts/{id}/dismiss`

Reglas clave:

- Registrar un gasto nunca falla por saldo insuficiente; una cuenta puede quedar
  en negativo y la UI la marca como “Por conciliar”.
- Las cuentas `tracking_only` y los gastos sin cuenta no alteran saldos.
- Los presupuestos usan rangos de fechas, zona horaria y filtros opcionales por
  cuenta/categoría; solo cuentan gastos confirmados.
- Los borradores son idempotentes por `(user_id, client_draft_id)` y
  `(user_id, dedupe_key)` y no afectan saldos ni presupuestos hasta `confirm`.

## Comandos

```bash
go test ./...
go build ./cmd/main.go
sqlc generate
```

Las migraciones viven en `internal/db/migrations/`; `000006_add_planning_features`
es aditiva y requiere desplegar primero la API nueva antes de habilitar
escrituras negativas (ver `docs/architecture/monorepo-migration.md`).
