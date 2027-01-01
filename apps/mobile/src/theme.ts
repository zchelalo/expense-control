export const colors = {
  bg: '#f2f5f2',
  surface: '#ffffff',
  ink: '#142321',
  muted: '#5b6b67',
  line: '#d5dfd9',
  brand: '#0f4c4a',
  brandSoft: '#d9efeb',
  expense: '#ad2d1f',
  income: '#176b46',
  warning: '#a95d08',
  warningSoft: '#fff1d6',
  dangerSoft: '#fbe4e1',
}

export function money(value: number): string {
  return new Intl.NumberFormat('es-MX', {
    style: 'currency',
    currency: 'MXN',
    minimumFractionDigits: 2,
  }).format(value)
}

export function dateLabel(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat('es-MX', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

export function budgetStatus(status: string): string {
  if (status === 'exceeded') return 'Excedido'
  if (status === 'warning') return 'Cerca del límite'
  return 'En ritmo'
}
