import { requireNativeModule } from 'expo-modules-core'
import {
  type BankSettings,
  defaultBankSettings,
} from '../features/notifications/parser'
import type { QueuedDraft } from '../types'

interface BankNotificationsNativeModule {
  isNotificationAccessGranted(): boolean
  openNotificationAccessSettings(): Promise<void>
  getBankSettings(): string
  setBankSettings(settings: string): void
  consumePendingEvents(): string
}

let nativeModule: BankNotificationsNativeModule | null = null
try {
  nativeModule =
    requireNativeModule<BankNotificationsNativeModule>('BankNotifications')
} catch {
  nativeModule = null
}

export const bankNotificationsAvailable = nativeModule != null

export function isNotificationAccessGranted(): boolean {
  try {
    return nativeModule?.isNotificationAccessGranted() ?? false
  } catch {
    return false
  }
}

export async function openNotificationAccessSettings(): Promise<void> {
  if (!nativeModule) return
  await nativeModule.openNotificationAccessSettings()
}

export function loadBankSettings(): BankSettings {
  if (!nativeModule) return defaultBankSettings
  try {
    const raw = nativeModule.getBankSettings()
    if (!raw || raw === '{}') return defaultBankSettings
    const parsed = JSON.parse(raw) as Partial<BankSettings>
    return {
      enabled: Boolean(parsed.enabled),
      banks: {
        banamex: {
          enabled: parsed.banks?.banamex?.enabled ?? true,
          packages: parsed.banks?.banamex?.packages ?? [],
        },
        nu: {
          enabled: parsed.banks?.nu?.enabled ?? true,
          packages: parsed.banks?.nu?.packages ?? [],
        },
        rappicard: {
          enabled: parsed.banks?.rappicard?.enabled ?? true,
          packages: parsed.banks?.rappicard?.packages ?? [],
        },
      },
    }
  } catch {
    return defaultBankSettings
  }
}

export function saveBankSettings(settings: BankSettings): void {
  nativeModule?.setBankSettings(JSON.stringify(settings))
}

export function consumeNativeDrafts(): QueuedDraft[] {
  if (!nativeModule) return []
  try {
    const raw = nativeModule.consumePendingEvents()
    const parsed = JSON.parse(raw) as QueuedDraft[]
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}
