export function formatMoney(value: number, currency = 'MXN'): string {
  return new Intl.NumberFormat('es-MX', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
  }).format(value)
}

export function formatDate(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat('es-MX', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date)
}

export function formatDateTime(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat('es-MX', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

export function todayInput(): string {
  const now = new Date()
  const offset = now.getTimezoneOffset() * 60_000
  return new Date(now.getTime() - offset).toISOString().slice(0, 10)
}

export function dateInputToISO(dateOnly: string): string {
  if (!dateOnly) return new Date().toISOString()
  const today = todayInput()
  if (dateOnly === today) return new Date().toISOString()
  return new Date(`${dateOnly}T12:00:00`).toISOString()
}

export function isoToDateInput(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return todayInput()
  const offset = date.getTimezoneOffset() * 60_000
  return new Date(date.getTime() - offset).toISOString().slice(0, 10)
}

export function dateOnlyToRangeISO(dateOnly: string, end: boolean): string {
  if (!dateOnly) return ''
  const date = new Date(`${dateOnly}T${end ? '23:59:59.999' : '00:00:00.000'}`)
  return date.toISOString()
}

export function budgetStatusLabel(status: string): string {
  if (status === 'exceeded') return 'Excedido'
  if (status === 'warning') return 'Cerca del límite'
  return 'En ritmo'
}

export function accountKindLabel(kind: string): string {
  if (kind === 'credit_card') return 'Tarjeta de crédito'
  if (kind === 'tracking_only') return 'Solo seguimiento'
  return 'Débito / efectivo'
}

export function localTimezone(): string {
  try {
    return (
      Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Mexico_City'
    )
  } catch {
    return 'America/Mexico_City'
  }
}
