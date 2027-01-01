# Migración a monorepo

## Decisión

El desarrollo activo se consolida en un monorepo Nx + pnpm con:

- `apps/api` (Go), copia canónica del backend.
- `apps/web` (React + Vite), SPA servida bajo `/app/`.
- `apps/landing` (Astro), landing estática servida en `/`.
- `apps/mobile` (Expo/React Native), captura manual y borradores desde
  notificaciones Android.
- `apps/web-e2e` (Playwright).

Los repositorios satélite `expense-control-back` y `expense-control-ui` se
mantienen intactos como respaldo de rollback. No se modificó `.gitmodules` ni
el historial de Git en este corte; la consolidación definitiva de historial y
retiro de gitlinks se realizará cuando el monorepo pase CI y validación de
despliegue.

## Compatibilidad

- La API existente sigue montada en `/api/v1/account`, `/movement`, `/category`,
  `/movement-type` y `/auth`.
- La nueva superficie de la SPA y móvil vive en `/api/v1/accounts`,
  `/movements`, `/budgets` y `/drafts`.
- La migración `000006_add_planning_features` es aditiva: amplía `accounts` y
  `movements`, y agrega `budgets` y `expense_drafts`. No elimina columnas ni
  cambia contratos existentes.
- `POST /movement/{account_id}` permanece como compatibilidad; ya no bloquea
  por saldo insuficiente y el dominio de cuenta acepta saldos negativos.

## Rollback

1. **Código:** volver al commit previo del monorepo o desplegar la imagen previa
   de API/frontend. Los repositorios satélite no se alteraron.
2. **Base de datos:** las escrituras nuevas pueden dejar saldos negativos o
   movimientos con la cuenta oculta “Sin cuenta”. La versión anterior del
   backend rechaza `NewBalance` negativo al leer cuentas, por lo que no se debe
   hacer rollback de API después de habilitar escrituras negativas: primero se
   despliega la versión nueva y cualquier rollback de datos requiere restaurar
   el snapshot previo. La migración `000006.down.sql` existe para entornos
   desechables, no para producción con datos nuevos.
3. **Frontend:** la imagen nginx sirve Astro y SPA desde el mismo dominio; se
   puede volver a la imagen Next.js anterior manteniendo `/api/*` sin cambios.

## Validación del corte

- `go test ./...` y `pnpm nx run api:build`.
- `scripts/ci/api-integration.sh` con PostgreSQL 17.6 efímero.
- `pnpm check:web`, `pnpm check:landing`.
- `scripts/ci/web-e2e.sh` en desktop y móvil.
- `pnpm nx run infra:terraform-validate`.
