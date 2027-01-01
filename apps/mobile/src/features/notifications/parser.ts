export type BankKey = 'banamex' | 'nu' | 'rappicard'

export interface BankSettings {
  enabled: boolean
  banks: Record<BankKey, { enabled: boolean; packages: string[] }>
}

export interface RawNotification {
  packageName: string
  title: string
  text: string
  bigText?: string
  postTime: number
  key?: string
}

export interface ParsedDraft {
  client_draft_id: string
  dedupe_key: string
  source_channel: 'android_notification'
  bank_key: BankKey
  amount?: number
  currency?: string
  merchant_name?: string
  occurred_at: string
  parse_confidence: 'high' | 'partial'
}

export const defaultBankSettings: BankSettings = {
  enabled: false,
  banks: {
    banamex: { enabled: true, packages: [] },
    nu: { enabled: true, packages: [] },
    rappicard: { enabled: true, packages: [] },
  },
}

const IGNORE_PATTERN =
  /(c[oó]digo|otp|verificaci[oó]n|promoci[oó]n|promociones|estado de cuenta|recibiste|transferencia|abono|reembolso|pago recibido|gracias por)/i

const CHARGE_SIGNAL = /\b(compra|cargo|retiro)\b/i

export function isPackageAllowed(
  settings: BankSettings,
  packageName: string,
): BankKey | null {
  if (!settings.enabled) return null
  for (const bank of ['banamex', 'nu', 'rappicard'] as BankKey[]) {
    const bankSettings = settings.banks[bank]
    if (
      bankSettings.enabled &&
      bankSettings.packages.some((pkg) => pkg.trim() === packageName)
    ) {
      return bank
    }
  }
  return null
}

export function parseBankNotification(
  notification: RawNotification,
  settings: BankSettings,
): ParsedDraft | null {
  const bankKey = isPackageAllowed(settings, notification.packageName)
  if (!bankKey) return null

  const title = notification.title.trim()
  const text = notification.text.trim()
  const bigText = notification.bigText?.trim() ?? ''
  const body = [text, bigText].filter(Boolean).join('\n')
  const combined = `${title}\n${body}`

  if (!combined.trim() || IGNORE_PATTERN.test(combined)) return null

  const occurredAt = new Date(
    notification.postTime > 0 ? notification.postTime : Date.now(),
  ).toISOString()

  const parsed =
    bankKey === 'banamex'
      ? parseBanamex(combined, occurredAt)
      : bankKey === 'nu'
        ? parseNu(title, body, occurredAt)
        : null

  if (parsed) return parsed

  // Unrecognized notification from an allowlisted bank: never invent amount or
  // merchant. Keep a partial draft only when there is an explicit charge signal.
  if (CHARGE_SIGNAL.test(combined) && /\$|MXN/i.test(combined)) {
    return {
      client_draft_id: newUuid(),
      dedupe_key: buildDedupeKey(bankKey, undefined, undefined, occurredAt),
      source_channel: 'android_notification',
      bank_key: bankKey,
      occurred_at: occurredAt,
      parse_confidence: 'partial',
    }
  }

  return null
}

function parseBanamex(
  combined: string,
  fallbackTime: string,
): ParsedDraft | null {
  const match = combined.match(
    /Retiro\/Compra\s+(.+?)\s+monto\s+\$?\s*([\d,]+(?:\.\d{1,2})?)\s+el\s+(\d{2})\/(\d{2})\/(\d{2})(?:\s+(\d{2}):(\d{2}):(\d{2})\s*(AM|PM))?/i,
  )
  if (!match) return null
  const merchant = match[1].trim()
  const amount = parseAmount(match[2])
  if (!merchant || amount == null) return null

  let occurredAt = fallbackTime
  if (match[3] && match[4] && match[5]) {
    const day = Number(match[3])
    const month = Number(match[4])
    const year = 2000 + Number(match[5])
    let hour = match[6] ? Number(match[6]) : 12
    const minute = match[7] ? Number(match[7]) : 0
    const second = match[8] ? Number(match[8]) : 0
    const meridiem = match[9]?.toUpperCase()
    if (meridiem === 'AM' && hour === 12) hour = 0
    if (meridiem === 'PM' && hour < 12) hour += 12
    const date = new Date(year, month - 1, day, hour, minute, second)
    if (!Number.isNaN(date.getTime())) occurredAt = date.toISOString()
  }

  return {
    client_draft_id: newUuid(),
    dedupe_key: buildDedupeKey('banamex', amount, merchant, occurredAt),
    source_channel: 'android_notification',
    bank_key: 'banamex',
    amount,
    currency: 'MXN',
    merchant_name: merchant,
    occurred_at: occurredAt,
    parse_confidence: 'high',
  }
}

function parseNu(
  title: string,
  body: string,
  fallbackTime: string,
): ParsedDraft | null {
  const titleAmount = title.match(
    /Compra aprobada por\s*\$\s*([\d,]+(?:\.\d{1,2})?)/i,
  )
  const bodyMatch = body.match(
    /Compraste en\s+(.+?)\s+con tu tarjeta(?:[^.]*?terminaci[oó]n\s+(\d{4}))?[^.]*?por\s*\$\s*([\d,]+(?:\.\d{1,2})?)/i,
  )
  const amount = parseAmount(titleAmount?.[1] ?? bodyMatch?.[3])
  if (amount == null) return null
  const merchant = bodyMatch?.[1]?.trim() || undefined

  return {
    client_draft_id: newUuid(),
    dedupe_key: buildDedupeKey('nu', amount, merchant, fallbackTime),
    source_channel: 'android_notification',
    bank_key: 'nu',
    amount,
    currency: 'MXN',
    merchant_name: merchant,
    occurred_at: fallbackTime,
    parse_confidence: merchant ? 'high' : 'partial',
  }
}

function parseAmount(raw: string | undefined): number | undefined {
  if (!raw) return undefined
  const value = Number(raw.replace(/,/g, ''))
  return Number.isFinite(value) && value > 0 ? value : undefined
}

export function buildDedupeKey(
  bankKey: BankKey,
  amount: number | undefined,
  merchant: string | undefined,
  occurredAt: string,
): string {
  const timestamp = new Date(occurredAt).getTime()
  const bucket = Number.isNaN(timestamp) ? 0 : Math.floor(timestamp / 120_000)
  const normalizedMerchant = (merchant ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
  const source = `${bankKey}|${amount != null ? Math.round(amount * 100) : ''}|${normalizedMerchant}|${bucket}`
  return `${bankKey}:${fnv1a(source, 0x811c9dc5)}${fnv1a(source, 0x9e3779b9)}`
}

function fnv1a(value: string, seed: number): string {
  let hash = seed >>> 0
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index)
    hash = Math.imul(hash, 0x01000193) >>> 0
  }
  return hash.toString(16).padStart(8, '0')
}

function newUuid(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (char) => {
    const random = Math.floor(Math.random() * 16)
    const value = char === 'x' ? random : (random & 0x3) | 0x8
    return value.toString(16)
  })
}
