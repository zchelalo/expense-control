import { useState } from 'react'
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native'
import { login, register } from '../api/client'
import { colors } from '../theme'

interface AuthScreenProps {
  onAuthenticated: () => void
}

export function AuthScreen({ onAuthenticated }: AuthScreenProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const submit = async () => {
    setError('')
    setBusy(true)
    try {
      if (mode === 'login') await login(email.trim(), password)
      else await register(email.trim(), password)
      onAuthenticated()
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No se pudo iniciar sesión.',
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <View style={styles.page}>
      <View style={styles.card}>
        <Text style={styles.eyebrow}>Expense Control</Text>
        <Text style={styles.title}>Gastos claros, sin burocracia.</Text>
        <Text style={styles.body}>
          Registra gastos en segundos y convierte notificaciones bancarias en
          borradores editables. Nada se contabiliza sin tu confirmación.
        </Text>
        <View style={styles.segment}>
          {(['login', 'register'] as const).map((item) => (
            <Pressable
              key={item}
              onPress={() => setMode(item)}
              style={[
                styles.segmentItem,
                mode === item && styles.segmentActive,
              ]}
            >
              <Text
                style={[
                  styles.segmentText,
                  mode === item && styles.segmentTextActive,
                ]}
              >
                {item === 'login' ? 'Entrar' : 'Crear cuenta'}
              </Text>
            </Pressable>
          ))}
        </View>
        <Text style={styles.label}>Correo</Text>
        <TextInput
          style={styles.input}
          value={email}
          onChangeText={setEmail}
          autoCapitalize='none'
          autoComplete='email'
          keyboardType='email-address'
          placeholder='tu@correo.com'
          placeholderTextColor={colors.muted}
        />
        <Text style={styles.label}>Contraseña</Text>
        <TextInput
          style={styles.input}
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
        />
        {error ? <Text style={styles.error}>{error}</Text> : null}
        <Pressable
          style={[styles.primary, busy && styles.disabled]}
          onPress={() => void submit()}
          disabled={busy}
        >
          {busy ? (
            <ActivityIndicator color='white' />
          ) : (
            <Text style={styles.primaryText}>
              {mode === 'login' ? 'Entrar' : 'Crear cuenta'}
            </Text>
          )}
        </Pressable>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    justifyContent: 'center',
    padding: 20,
    backgroundColor: colors.bg,
  },
  card: {
    gap: 10,
    padding: 22,
    borderRadius: 22,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
  },
  eyebrow: {
    color: colors.brand,
    fontWeight: '800',
    fontSize: 12,
    letterSpacing: 1.1,
    textTransform: 'uppercase',
  },
  title: { fontSize: 28, lineHeight: 32, fontWeight: '800', color: colors.ink },
  body: { color: colors.muted, lineHeight: 21, marginBottom: 8 },
  segment: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: 12,
    backgroundColor: colors.bg,
    gap: 4,
  },
  segmentItem: { flex: 1, padding: 10, borderRadius: 9, alignItems: 'center' },
  segmentActive: { backgroundColor: colors.surface },
  segmentText: { color: colors.muted, fontWeight: '700' },
  segmentTextActive: { color: colors.brand },
  label: { color: colors.muted, fontSize: 12, fontWeight: '700', marginTop: 4 },
  input: {
    minHeight: 48,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: 12,
    color: colors.ink,
    backgroundColor: 'white',
  },
  primary: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
    borderRadius: 11,
    backgroundColor: colors.brand,
    marginTop: 8,
  },
  primaryText: { color: 'white', fontWeight: '800' },
  disabled: { opacity: 0.6 },
  error: { color: colors.expense, fontWeight: '600' },
})
