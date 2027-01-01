# Expense Control Mobile

App Expo/React Native para captura rápida y borradores a partir de
notificaciones bancarias en Android.

## Desarrollo

```bash
cp .env.example .env
# Ajusta EXPO_PUBLIC_API_URL a la IP accesible desde tu emulador/dispositivo
pnpm start
```

`pnpm start` sirve para la UI, pero la lectura de notificaciones requiere un
Development Build o APK nativo (no funciona en Expo Go):

```bash
pnpm exec expo prebuild --platform android
pnpm exec expo run:android
```

La app obtiene el permiso `BIND_NOTIFICATION_LISTENER_SERVICE` mediante el
módulo local `modules/bank-notifications` y lo solicita desde Ajustes de Android
con consentimiento explícito en la pestaña **Bancos**.

## Privacidad

- La captura está desactivada por defecto.
- Solo se procesan los `packageName` que el usuario agregue y active por banco.
- El parseo ocurre en el dispositivo (Kotlin en segundo plano y TypeScript para
  pruebas/desarrollo).
- El texto original de la notificación se descarta en memoria; nunca se guarda
  ni se envía a la API. Solo se envían campos estructurados del borrador.
- Nada afecta saldos ni presupuestos hasta que el usuario confirma el borrador.
- iOS no permite leer notificaciones de otras apps: en iOS solo está la captura
  rápida manual y la bandeja de borradores.

## Bancos soportados

- **Banamex**: `Retiro/Compra ... monto $ ... el dd/mm/aa hh:mm:ss AM/PM`.
- **Nu**: `Compra aprobada por $... / Compraste en ... con tu tarjeta ...`.
- **Rappicard**: sin muestras verificadas todavía; un cargo con señal clara crea
  un borrador parcial sin inventar monto ni comercio.

Los `packageName` no se hardcodean porque deben verificarse en el teléfono real.
Agrégalos en **Bancos** usando el identificador de la app bancaria (por ejemplo,
visible con `adb shell dumpsys notification --noredact` en un entorno de
pruebas). No se recomienda usar la captura automática sobre notificaciones de
correo aunque contengan avisos del banco.

## Pruebas

```bash
pnpm test        # parser con muestras anonimizadas
pnpm typecheck
```
