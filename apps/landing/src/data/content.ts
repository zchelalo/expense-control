export type Locale = 'es' | 'en'

export interface LandingContent {
  htmlLang: string
  title: string
  description: string
  nav: { app: string; features: string; workflow: string }
  hero: {
    eyebrow: string
    title: string
    body: string
    primary: string
    secondary: string
    note: string
  }
  features: {
    title: string
    items: Array<{ title: string; body: string; tag: string }>
  }
  workflow: {
    title: string
    steps: Array<{ number: string; title: string; body: string }>
  }
  cta: { title: string; body: string; button: string }
  footer: string
}

export const content: Record<Locale, LandingContent> = {
  es: {
    htmlLang: 'es',
    title: 'Expense Control — Gastos claros, sin burocracia',
    description:
      'Registra gastos en segundos, usa presupuestos flexibles y convierte notificaciones bancarias en borradores editables.',
    nav: { app: 'Abrir app', features: 'Funciones', workflow: 'Cómo funciona' },
    hero: {
      eyebrow: 'Finanzas personales sin fricción',
      title: 'Registra el gasto primero. Concilia después.',
      body: 'Una forma más simple de manejar tu dinero: sin bloqueos por saldo, con presupuestos a tu medida y borradores que solo se contabilizan cuando tú confirmas.',
      primary: 'Entrar a la app',
      secondary: 'Crear cuenta',
      note: 'Web + Android. Tu historial y presupuestos siempre bajo tu control.',
    },
    features: {
      title: 'Menos burocracia, más claridad',
      items: [
        {
          tag: 'Registro rápido',
          title: 'Un gasto en segundos',
          body: 'Monto, tipo y guardar. Categoría, cuenta, fecha y nota son opcionales; puedes añadirlas ahora o después.',
        },
        {
          tag: 'Sin bloqueos',
          title: 'El saldo no decide si puedes registrar',
          body: 'Si una cuenta queda en negativo, la marcamos como “Por conciliar”. También puedes usar cuentas de solo seguimiento o registrar sin cuenta.',
        },
        {
          tag: 'Presupuestos flexibles',
          title: 'Tus fechas, tus filtros',
          body: 'Crea límites por quincena, mes, viaje o cualquier rango. Filtra por cuenta y categoría, y recibe avisos sin bloquear nuevos gastos.',
        },
        {
          tag: 'Android',
          title: 'Borradores desde notificaciones',
          body: 'Con tu permiso explícito, detectamos cargos de Banamex, Nu y Rappicard en el dispositivo y prellenamos un borrador editable. Nada se contabiliza sin confirmación.',
        },
      ],
    },
    workflow: {
      title: 'Así de simple',
      steps: [
        {
          number: '01',
          title: 'Registra',
          body: 'Captura un gasto con lo mínimo indispensable.',
        },
        {
          number: '02',
          title: 'Revisa',
          body: 'Confirma borradores o completa categoría y cuenta cuando quieras.',
        },
        {
          number: '03',
          title: 'Planifica',
          body: 'Mira el avance de tus presupuestos y ajusta sin penalizaciones.',
        },
      ],
    },
    cta: {
      title: 'Empieza con lo que tienes hoy',
      body: 'No necesitas cargar todos tus saldos para empezar a entender tus gastos.',
      button: 'Abrir Expense Control',
    },
    footer: 'Expense Control · Gestión personal de gastos',
  },
  en: {
    htmlLang: 'en',
    title: 'Expense Control — Clear spending, less friction',
    description:
      'Log expenses in seconds, use flexible budgets and turn bank notifications into editable drafts.',
    nav: { app: 'Open app', features: 'Features', workflow: 'How it works' },
    hero: {
      eyebrow: 'Personal finance without friction',
      title: 'Log the expense first. Reconcile later.',
      body: 'A simpler way to manage your money: no balance blocks, budgets that fit your dates, and drafts that only count after you confirm them.',
      primary: 'Open the app',
      secondary: 'Create account',
      note: 'Web + Android. Your history and budgets stay under your control.',
    },
    features: {
      title: 'Less paperwork, more clarity',
      items: [
        {
          tag: 'Quick capture',
          title: 'An expense in seconds',
          body: 'Amount, type, save. Category, account, date and note are optional; add them now or later.',
        },
        {
          tag: 'No blocks',
          title: 'Your balance does not gate your records',
          body: 'If an account goes negative, we flag it as “To reconcile”. You can also use tracking-only accounts or log without an account.',
        },
        {
          tag: 'Flexible budgets',
          title: 'Your dates, your filters',
          body: 'Set limits for a pay period, month, trip or custom range. Filter by account and category; alerts never block new expenses.',
        },
        {
          tag: 'Android',
          title: 'Drafts from notifications',
          body: 'With explicit permission, we detect Banamex, Nu and Rappicard charges on-device and prefill an editable draft. Nothing counts until you confirm.',
        },
      ],
    },
    workflow: {
      title: 'It is this simple',
      steps: [
        {
          number: '01',
          title: 'Log',
          body: 'Capture an expense with only the essentials.',
        },
        {
          number: '02',
          title: 'Review',
          body: 'Confirm drafts or fill category and account whenever you want.',
        },
        {
          number: '03',
          title: 'Plan',
          body: 'Track budget progress and adjust without penalties.',
        },
      ],
    },
    cta: {
      title: 'Start with what you have today',
      body: 'You do not need to load every balance to understand your spending.',
      button: 'Open Expense Control',
    },
    footer: 'Expense Control · Personal expense tracking',
  },
}
