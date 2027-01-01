import { describe, expect, it } from 'vitest'
import {
  accountKindLabel,
  budgetStatusLabel,
  dateOnlyToRangeISO,
  formatMoney,
  isoToDateInput,
  todayInput,
} from './format'

describe('format helpers', () => {
  it('labels budget states with clear copy', () => {
    expect(budgetStatusLabel('ok')).toBe('En ritmo')
    expect(budgetStatusLabel('warning')).toBe('Cerca del límite')
    expect(budgetStatusLabel('exceeded')).toBe('Excedido')
  })

  it('maps account kinds to product language', () => {
    expect(accountKindLabel('credit_card')).toBe('Tarjeta de crédito')
    expect(accountKindLabel('tracking_only')).toBe('Solo seguimiento')
    expect(accountKindLabel('debit_cash')).toBe('Débito / efectivo')
  })

  it('builds inclusive local-day boundaries', () => {
    const start = new Date(dateOnlyToRangeISO('2026-03-01', false))
    const end = new Date(dateOnlyToRangeISO('2026-03-01', true))
    expect(start.getFullYear()).toBe(2026)
    expect(start.getMonth()).toBe(2)
    expect(start.getDate()).toBe(1)
    expect(start.getHours()).toBe(0)
    expect(end.getHours()).toBe(23)
    expect(end.getMinutes()).toBe(59)
  })

  it('round-trips a date input through an ISO timestamp', () => {
    const input = todayInput()
    const parsed = isoToDateInput(new Date().toISOString())
    expect(parsed).toBe(input)
  })

  it('formats MXN money', () => {
    expect(formatMoney(1234.5)).toContain('1,234.50')
  })
})
