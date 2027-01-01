import { StatusBar } from 'expo-status-bar'
import { useCallback, useEffect, useState } from 'react'
import {
  ActivityIndicator,
  AppState,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native'
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context'
import {
  listAccounts,
  listBudgets,
  listCategories,
  listDrafts,
  listMovements,
  logout,
} from './src/api/client'
import { loadTokens } from './src/api/tokens'
import { AuthScreen } from './src/screens/AuthScreen'
import { BankSettingsScreen } from './src/screens/BankSettingsScreen'
import { BudgetsScreen } from './src/screens/BudgetsScreen'
import { CaptureScreen } from './src/screens/CaptureScreen'
import { DraftsScreen } from './src/screens/DraftsScreen'
import { pullAndSyncDrafts } from './src/sync'
import { colors } from './src/theme'
import type { Account, Budget, Category, Draft, Movement } from './src/types'

type Tab = 'capture' | 'drafts' | 'budgets' | 'banks'

export default function App() {
  return (
    <SafeAreaProvider>
      <StatusBar style='dark' />
      <Root />
    </SafeAreaProvider>
  )
}

function Root() {
  const [authState, setAuthState] = useState<'checking' | 'out' | 'in'>(
    'checking',
  )
  const [tab, setTab] = useState<Tab>('capture')
  const [accounts, setAccounts] = useState<Account[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [movements, setMovements] = useState<Movement[]>([])
  const [budgets, setBudgets] = useState<Budget[]>([])
  const [drafts, setDrafts] = useState<Draft[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const showMessage = useCallback((value: string) => {
    setMessage(value)
    setTimeout(() => setMessage(''), 4000)
  }, [])

  const loadAll = useCallback(async () => {
    setError('')
    setLoading(true)
    try {
      const [
        nextAccounts,
        nextCategories,
        nextMovements,
        nextBudgets,
        nextDrafts,
      ] = await Promise.all([
        listAccounts(),
        listCategories(),
        listMovements(),
        listBudgets(),
        listDrafts(),
      ])
      setAccounts(nextAccounts)
      setCategories(nextCategories)
      setMovements(nextMovements)
      setBudgets(nextBudgets)
      setDrafts(nextDrafts)
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No se pudieron cargar los datos.',
      )
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadTokens().then((tokens) => {
      setAuthState(tokens ? 'in' : 'out')
    })
  }, [])

  useEffect(() => {
    if (authState !== 'in') return
    let cancelled = false
    void (async () => {
      await pullAndSyncDrafts().catch(() => 0)
      if (!cancelled) await loadAll()
    })()
    return () => {
      cancelled = true
    }
  }, [authState, loadAll])

  useEffect(() => {
    if (authState !== 'in') return
    const subscription = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        void pullAndSyncDrafts()
          .catch(() => 0)
          .then(() => loadAll())
      }
    })
    return () => subscription.remove()
  }, [authState, loadAll])

  const signOut = async () => {
    await logout()
    setAccounts([])
    setCategories([])
    setMovements([])
    setBudgets([])
    setDrafts([])
    setAuthState('out')
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      {authState === 'checking' ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.brand} />
          <Text style={styles.muted}>Cargando Expense Control…</Text>
        </View>
      ) : authState === 'out' ? (
        <AuthScreen onAuthenticated={() => setAuthState('in')} />
      ) : (
        <View style={styles.shell}>
          <View style={styles.header}>
            <View style={styles.brand}>
              <View style={styles.brandMark}>
                <Text style={styles.brandMarkText}>$</Text>
              </View>
              <Text style={styles.brandText}>Expense Control</Text>
            </View>
            <Pressable style={styles.logout} onPress={() => void signOut()}>
              <Text style={styles.logoutText}>Salir</Text>
            </Pressable>
          </View>

          <View style={styles.tabs}>
            {(
              [
                ['capture', 'Captura'],
                ['drafts', 'Borradores'],
                ['budgets', 'Presupuestos'],
                ['banks', 'Bancos'],
              ] as Array<[Tab, string]>
            ).map(([key, label]) => (
              <Pressable
                key={key}
                style={[styles.tab, tab === key && styles.tabActive]}
                onPress={() => setTab(key)}
              >
                <Text
                  style={[styles.tabText, tab === key && styles.tabTextActive]}
                >
                  {label}
                  {key === 'drafts' && drafts.length > 0
                    ? ` (${drafts.length})`
                    : ''}
                </Text>
              </Pressable>
            ))}
          </View>

          {message ? (
            <View style={styles.message}>
              <Text style={styles.messageText}>{message}</Text>
            </View>
          ) : null}
          {error ? (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{error}</Text>
            </View>
          ) : null}

          <ScrollView
            style={styles.content}
            contentContainerStyle={styles.contentInner}
            keyboardShouldPersistTaps='handled'
          >
            {loading && movements.length === 0 && drafts.length === 0 ? (
              <ActivityIndicator
                color={colors.brand}
                style={{ marginTop: 30 }}
              />
            ) : tab === 'capture' ? (
              <CaptureScreen
                accounts={accounts}
                categories={categories}
                movements={movements}
                onSaved={() => void loadAll()}
                onMessage={showMessage}
              />
            ) : tab === 'drafts' ? (
              <DraftsScreen
                drafts={drafts}
                accounts={accounts}
                categories={categories}
                onChanged={() => void loadAll()}
                onMessage={showMessage}
              />
            ) : tab === 'budgets' ? (
              <BudgetsScreen budgets={budgets} />
            ) : (
              <BankSettingsScreen
                onSynced={() => void loadAll()}
                onMessage={showMessage}
              />
            )}
            {error ? (
              <Pressable style={styles.retry} onPress={() => void loadAll()}>
                <Text style={styles.retryText}>Reintentar carga</Text>
              </Pressable>
            ) : null}
          </ScrollView>
        </View>
      )}
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10 },
  muted: { color: colors.muted },
  shell: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  brandMark: {
    width: 30,
    height: 30,
    borderRadius: 9,
    backgroundColor: colors.brand,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandMarkText: { color: 'white', fontWeight: '800' },
  brandText: { color: colors.ink, fontWeight: '800', fontSize: 17 },
  logout: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: colors.line,
  },
  logoutText: { color: colors.muted, fontWeight: '700', fontSize: 12 },
  tabs: {
    flexDirection: 'row',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 4,
    borderRadius: 9,
  },
  tabActive: { backgroundColor: colors.brandSoft },
  tabText: { color: colors.muted, fontSize: 12, fontWeight: '700' },
  tabTextActive: { color: colors.brand },
  message: {
    marginHorizontal: 14,
    marginTop: 10,
    padding: 10,
    borderRadius: 10,
    backgroundColor: colors.brandSoft,
  },
  messageText: { color: colors.brand, fontWeight: '700', fontSize: 13 },
  errorBox: {
    marginHorizontal: 14,
    marginTop: 10,
    padding: 10,
    borderRadius: 10,
    backgroundColor: colors.dangerSoft,
  },
  errorText: { color: colors.expense, fontWeight: '700', fontSize: 13 },
  content: { flex: 1 },
  contentInner: { padding: 14, paddingBottom: 48, gap: 12 },
  retry: {
    alignItems: 'center',
    padding: 12,
    borderRadius: 10,
    backgroundColor: colors.brandSoft,
  },
  retryText: { color: colors.brand, fontWeight: '800' },
})
