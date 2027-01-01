import { useEffect, useState } from 'react'
import {
  Platform,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native'
import type { BankKey, BankSettings } from '../features/notifications/parser'
import {
  bankNotificationsAvailable,
  isNotificationAccessGranted,
  loadBankSettings,
  openNotificationAccessSettings,
  saveBankSettings,
} from '../native/bankNotifications'
import { pullAndSyncDrafts } from '../sync'
import { colors } from '../theme'

interface BankSettingsScreenProps {
  onSynced: () => void
  onMessage: (message: string) => void
}

const BANKS: Array<{ key: BankKey; label: string }> = [
  { key: 'banamex', label: 'Banamex' },
  { key: 'nu', label: 'Nu' },
  { key: 'rappicard', label: 'Rappicard' },
]

export function BankSettingsScreen({
  onSynced,
  onMessage,
}: BankSettingsScreenProps) {
  const [settings, setSettings] = useState<BankSettings>(() =>
    loadBankSettings(),
  )
  const [packages, setPackages] = useState<Record<BankKey, string>>(() => {
    const initial = loadBankSettings()
    return {
      banamex: initial.banks.banamex.packages.join(', '),
      nu: initial.banks.nu.packages.join(', '),
      rappicard: initial.banks.rappicard.packages.join(', '),
    }
  })
  const [granted, setGranted] = useState(
    () => bankNotificationsAvailable && isNotificationAccessGranted(),
  )
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (bankNotificationsAvailable) {
      setGranted(isNotificationAccessGranted())
    }
  }, [])

  if (Platform.OS === 'ios') {
    return (
      <View style={styles.card}>
        <Text style={styles.title}>Captura manual en iOS</Text>
        <Text style={styles.body}>
          iOS no permite que una app lea notificaciones de otras aplicaciones.
          Usa la pestaña Captura para registrar gastos en segundos y revisa los
          borradores sincronizados desde Android o la web.
        </Text>
      </View>
    )
  }

  const updateBank = (
    bank: BankKey,
    patch: Partial<BankSettings['banks'][BankKey]>,
  ) => {
    setSettings((current) => ({
      ...current,
      banks: {
        ...current.banks,
        [bank]: { ...current.banks[bank], ...patch },
      },
    }))
  }

  const persist = () => {
    const next: BankSettings = {
      enabled: settings.enabled,
      banks: {
        banamex: {
          enabled: settings.banks.banamex.enabled,
          packages: splitPackages(packages.banamex),
        },
        nu: {
          enabled: settings.banks.nu.enabled,
          packages: splitPackages(packages.nu),
        },
        rappicard: {
          enabled: settings.banks.rappicard.enabled,
          packages: splitPackages(packages.rappicard),
        },
      },
    }
    setSettings(next)
    saveBankSettings(next)
    onMessage('Configuración guardada.')
  }

  const syncNow = async () => {
    setBusy(true)
    try {
      const synced = await pullAndSyncDrafts()
      onMessage(
        synced > 0
          ? `${synced} borrador(es) sincronizado(s).`
          : 'No hay borradores nuevos.',
      )
      onSynced()
    } catch (err) {
      onMessage(
        err instanceof Error ? err.message : 'No se pudieron sincronizar.',
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <View style={styles.wrap}>
      <View style={styles.card}>
        <Text style={styles.title}>Lectura de notificaciones</Text>
        <Text style={styles.body}>
          Solo en Android. La app lee notificaciones de los bancos que actives,
          extrae monto y comercio en el dispositivo y descarta el texto
          original. Nunca guarda el mensaje completo ni códigos, y nada se
          contabiliza sin tu confirmación.
        </Text>
        {!bankNotificationsAvailable ? (
          <View style={styles.warning}>
            <Text style={styles.warningText}>
              Esta función necesita un Development Build o APK nativo. No está
              disponible en Expo Go.
            </Text>
          </View>
        ) : (
          <Text style={styles.permission}>
            Permiso de acceso a notificaciones:{' '}
            {granted ? 'Otorgado' : 'No otorgado'}
          </Text>
        )}
        <View style={styles.row}>
          <View style={{ flex: 1 }}>
            <Text style={styles.rowTitle}>Activar captura consentida</Text>
            <Text style={styles.rowBody}>
              Desactivada por defecto. Puedes apagarla o revocarla cuando
              quieras.
            </Text>
          </View>
          <Switch
            value={settings.enabled}
            onValueChange={(enabled) =>
              setSettings((current) => ({ ...current, enabled }))
            }
          />
        </View>
        <Pressable
          style={[
            styles.secondary,
            !bankNotificationsAvailable && styles.disabled,
          ]}
          disabled={!bankNotificationsAvailable}
          onPress={() => {
            void openNotificationAccessSettings().then(() =>
              setTimeout(
                () =>
                  setGranted(
                    bankNotificationsAvailable && isNotificationAccessGranted(),
                  ),
                800,
              ),
            )
          }}
        >
          <Text style={styles.secondaryText}>
            Abrir ajustes de acceso a notificaciones
          </Text>
        </Pressable>
        <Pressable
          style={styles.secondary}
          onPress={() =>
            setGranted(
              bankNotificationsAvailable && isNotificationAccessGranted(),
            )
          }
        >
          <Text style={styles.secondaryText}>Verificar permiso</Text>
        </Pressable>
      </View>

      {BANKS.map(({ key, label }) => (
        <View key={key} style={styles.card}>
          <View style={styles.row}>
            <Text style={styles.rowTitle}>{label}</Text>
            <Switch
              value={settings.banks[key].enabled}
              onValueChange={(enabled) => updateBank(key, { enabled })}
            />
          </View>
          <Text style={styles.label}>
            Paquetes de Android verificados (separados por coma)
          </Text>
          <TextInput
            style={styles.input}
            value={packages[key]}
            onChangeText={(value) =>
              setPackages((current) => ({ ...current, [key]: value }))
            }
            autoCapitalize='none'
            autoCorrect={false}
            placeholder='Sin configurar'
            placeholderTextColor={colors.muted}
          />
          <Text style={styles.rowBody}>
            No inventamos identificadores: agrega aquí el packageName de la app
            bancaria cuando lo verifiques en tu teléfono.
          </Text>
        </View>
      ))}

      <Pressable style={styles.primary} onPress={persist}>
        <Text style={styles.primaryText}>Guardar configuración</Text>
      </Pressable>
      <Pressable
        style={[styles.secondary, busy && styles.disabled]}
        onPress={() => void syncNow()}
        disabled={busy}
      >
        <Text style={styles.secondaryText}>Revisar y sincronizar ahora</Text>
      </Pressable>
    </View>
  )
}

function splitPackages(raw: string): string[] {
  return raw
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
}

const styles = StyleSheet.create({
  wrap: { gap: 10 },
  card: {
    gap: 8,
    padding: 15,
    borderRadius: 16,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
  },
  title: { fontSize: 17, fontWeight: '800', color: colors.ink },
  body: { color: colors.muted, lineHeight: 20, fontSize: 13 },
  warning: {
    padding: 10,
    borderRadius: 10,
    backgroundColor: colors.warningSoft,
  },
  warningText: { color: colors.warning, fontSize: 12, fontWeight: '700' },
  permission: { color: colors.ink, fontWeight: '700', fontSize: 13 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  rowTitle: { fontWeight: '800', color: colors.ink },
  rowBody: { color: colors.muted, fontSize: 12, lineHeight: 17 },
  label: { color: colors.muted, fontSize: 12, fontWeight: '700' },
  input: {
    minHeight: 44,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: 12,
    color: colors.ink,
    backgroundColor: 'white',
  },
  primary: {
    minHeight: 46,
    borderRadius: 11,
    backgroundColor: colors.brand,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryText: { color: 'white', fontWeight: '800' },
  secondary: {
    minHeight: 44,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  secondaryText: {
    color: colors.brand,
    fontWeight: '700',
    textAlign: 'center',
  },
  disabled: { opacity: 0.5 },
})
