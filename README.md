# Expense Control

Monorepo Nx + pnpm para gestionar gastos personales sin fricción: registra primero, concilia después.

## Estructura

- `apps/landing`: landing estática Astro (es/en), servida en `/`.
- `apps/web`: SPA React + Vite + TanStack Query, servida en `/app/`.
- `apps/api`: API Go modular (migrada desde `expense-control-back`), servida en `/api/`.
- `apps/mobile`: app Expo/React Native con captura manual y lectura consentida de notificaciones bancarias en Android.
- `apps/web-e2e`: Playwright (desktop y móvil).
- `infra`: Terraform AWS, Dockerfile de frontend (nginx) y guía de despliegue.
- `observability`: stack local y plantillas AWS.

`expense-control-back` y `expense-control-ui` permanecen como repositorios satélite congelados como respaldo de rollback durante la transición; el desarrollo activo se hace en `apps/`.

## Requisitos

- Node 24 y pnpm 10.15.
- Go 1.25+ (probado con 1.27).
- `sqlc` 1.29.
- Docker con Compose para PostgreSQL y pruebas de integración.

## Desarrollo

```bash
pnpm install
pnpm --dir apps/web dev          # SPA en http://127.0.0.1:5173/app/
pnpm --dir apps/landing dev      # landing en http://127.0.0.1:4321/
pnpm nx serve api                # API en http://127.0.0.1:8000
```

La SPA hace proxy de `/api` hacia `http://127.0.0.1:8000` en desarrollo. En
producción landing, SPA y API comparten dominio: `/`, `/app/` y `/api/`.

Para la app móvil:

```bash
cp apps/mobile/.env.example apps/mobile/.env
pnpm --dir apps/mobile start
```

La lectura de notificaciones de Banamex, Nu y Rappicard requiere un Development
Build/APK nativo (no funciona en Expo Go) y package names verificados en
Ajustes → Bancos. La app solo crea borradores: nada se contabiliza sin
confirmación.

## Flujos principales

- **Registro rápido:** monto y tipo (`Gasto` por defecto) bastan. Cuenta,
  categoría, descripción y fecha son opcionales. Un gasto nunca se bloquea por
  saldo insuficiente.
- **Cuentas:** débito/efectivo admite saldo negativo marcado como “Por
  conciliar”; tarjeta de crédito rastrea deuda y límite opcional; también hay
  cuentas de solo seguimiento y gastos sin cuenta.
- **Presupuestos:** rangos de fechas personalizados con filtros opcionales por
  cuenta y categoría. Los borradores no cuentan; superar el límite solo avisa.
- **Borradores Android:** lectura local consentida, sin guardar el texto
  original. Se sincronizan con idempotencia y se confirman desde móvil o web.

## Validación

```bash
pnpm check:api
pnpm check:web
pnpm check:landing
pnpm nx run infra:terraform-validate
bash scripts/ci/api-integration.sh
bash scripts/ci/web-e2e.sh
```

CI se ejecuta con Jenkins en el agente `linux-agent-v2` (`Jenkinsfile`):
dependencias con lockfile, landing, workspace afectado, integración de API con
PostgreSQL 17.6 efímero, E2E web en desktop/móvil y validación de Terraform.

## Notas de migración

- `docs/architecture/monorepo-migration.md` registra la estrategia de corte y
  rollback.
- La API conserva los endpoints históricos (`/account`, `/movement`) y añade
  `/accounts`, `/movements`, `/budgets` y `/drafts` para la SPA y móvil.
