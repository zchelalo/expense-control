import { useState } from 'react'
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native'
import { createMovement } from '../api/client'
import { colors, dateLabel, money } from '../theme'
import type { Account, Category, Movement } from '../types'

interface CaptureScreenProps {
  accounts: Account[]
  categories: Category[]
  movements: Movement[]
  onSaved: () => void
  onMessage: (message: string) => void
}

export function CaptureScreen({
  accounts,
  categories,
  movements,
  onSaved,
  onMessage,
}: CaptureScreenProps) {
  const [amount, setAmount] = useState('')
  const [type, setType] = useState<'expense' | 'income'>('expense')
  const [categoryId, setCategoryId] = useState('')
  const [accountId, setAccountId] = useState('')
  const [description, setDescription] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const save = async () => {
    setError('')
    const numeric = Number(amount)
    if (!Number.isFinite(numeric) || numeric <= 0) {
      setError('Ingresa un monto mayor a cero.')
      return
    }
    setBusy(true)
    try {
      await createMovement({
        amount: numeric,
        type,
        category_id: categoryId || null,
        account_id: accountId || null,
        description: description.trim(),
        occurred_at: new Date().toISOString(),
      })
      setAmount('')
      setDescription('')
      onMessage(type === 'expense' ? 'Gasto guardado.' : 'Ingreso guardado.')
      onSaved()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <View style={styles.wrap}>
      <View style={styles.card}>
        <Text style={styles.title}>Registro rápido</Text>
        <Text style={styles.helper}>
          Solo el monto es obligatorio. Categoría, cuenta y nota se pueden
          completar después.
        </Text>
        <View style={styles.amountRow}>
          <Text style={styles.currency}>$</Text>
          <TextInput
            style={styles.amountInput}
            value={amount}
            onChangeText={setAmount}
            keyboardType='decimal-pad'
            placeholder='0.00'
            placeholderTextColor={colors.muted}
          />
        </View>
        <View style={styles.segment}>
          {(['expense', 'income'] as const).map((item) => (
            <Pressable
              key={item}
              style={[
                styles.segmentItem,
                type === item && styles.segmentActive,
              ]}
              onPress={() => setType(item)}
            >
              <Text
                style={[
                  styles.segmentText,
                  type === item && styles.segmentTextActive,
                ]}
              >
                {item === 'expense' ? 'Gasto' : 'Ingreso'}
              </Text>
            </Pressable>
          ))}
        </View>
        <Text style={styles.label}>Categoría</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View style={styles.chips}>
            <Chip
              label='Sin categoría'
              selected={categoryId === ''}
              onPress={() => setCategoryId('')}
            />
            {categories.map((category) => (
              <Chip
                key={category.id}
                label={category.name}
                selected={categoryId === category.id}
                onPress={() => setCategoryId(category.id)}
              />
            ))}
          </View>
        </ScrollView>
        <Text style={styles.label}>Cuenta</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View style={styles.chips}>
            <Chip
              label='Sin cuenta'
              selected={accountId === ''}
              onPress={() => setAccountId('')}
            />
            {accounts.map((account) => (
              <Chip
                key={account.id}
                label={account.name}
                selected={accountId === account.id}
                onPress={() => setAccountId(account.id)}
              />
            ))}
          </View>
        </ScrollView>
        <TextInput
          style={styles.input}
          value={description}
          onChangeText={setDescription}
          placeholder='Comercio o nota (opcional)'
          placeholderTextColor={colors.muted}
        />
        {error ? <Text style={styles.error}>{error}</Text> : null}
        <Pressable
          style={[styles.primary, busy && styles.disabled]}
          onPress={() => void save()}
          disabled={busy}
        >
          {busy ? (
            <ActivityIndicator color='white' />
          ) : (
            <Text style={styles.primaryText}>
              {type === 'expense' ? 'Guardar gasto' : 'Guardar ingreso'}
            </Text>
          )}
        </Pressable>
      </View>

      <Text style={styles.sectionTitle}>Recientes</Text>
      {movements.slice(0, 6).map((movement) => (
        <View key={movement.id} style={styles.movement}>
          <View style={{ flex: 1 }}>
            <Text style={styles.movementTitle}>
              {movement.description || movement.category_name}
            </Text>
            <Text style={styles.movementMeta}>
              {movement.category_name} · {movement.account_name ?? 'Sin cuenta'}{' '}
              · {dateLabel(movement.occurred_at)}
            </Text>
          </View>
          <Text
            style={[
              styles.movementAmount,
              movement.movement_type_key === 'expense'
                ? styles.expense
                : styles.income,
            ]}
          >
            {movement.movement_type_key === 'expense' ? '−' : '+'}
            {money(movement.amount)}
          </Text>
        </View>
      ))}
      {movements.length === 0 ? (
        <Text style={styles.empty}>Aún no hay movimientos.</Text>
      ) : null}
    </View>
  )
}

function Chip({
  label,
  selected,
  onPress,
}: {
  label: string
  selected: boolean
  onPress: () => void
}) {
  return (
    <Pressable
      style={[styles.chip, selected && styles.chipSelected]}
      onPress={onPress}
    >
      <Text style={[styles.chipText, selected && styles.chipTextSelected]}>
        {label}
      </Text>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  wrap: { gap: 12 },
  card: {
    gap: 10,
    padding: 16,
    borderRadius: 18,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
  },
  title: { fontSize: 20, fontWeight: '800', color: colors.ink },
  helper: { color: colors.muted, fontSize: 13, lineHeight: 18 },
  amountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: colors.brand,
    borderRadius: 14,
    paddingHorizontal: 12,
  },
  currency: { fontSize: 26, fontWeight: '800', color: colors.ink },
  amountInput: {
    flex: 1,
    fontSize: 34,
    fontWeight: '800',
    color: colors.ink,
    paddingVertical: 8,
  },
  segment: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: 12,
    backgroundColor: colors.bg,
    gap: 4,
  },
  segmentItem: { flex: 1, alignItems: 'center', padding: 9, borderRadius: 9 },
  segmentActive: { backgroundColor: colors.surface },
  segmentText: { color: colors.muted, fontWeight: '700' },
  segmentTextActive: { color: colors.brand },
  label: { color: colors.muted, fontSize: 12, fontWeight: '700' },
  chips: { flexDirection: 'row', gap: 6, paddingVertical: 2 },
  chip: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 6,
    backgroundColor: colors.surface,
  },
  chipSelected: {
    borderColor: colors.brand,
    backgroundColor: colors.brandSoft,
  },
  chipText: { color: colors.ink, fontSize: 12, fontWeight: '600' },
  chipTextSelected: { color: colors.brand },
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
  disabled: { opacity: 0.6 },
  error: { color: colors.expense, fontWeight: '600' },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.ink,
    marginTop: 4,
  },
  movement: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 14,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
  },
  movementTitle: { color: colors.ink, fontWeight: '700' },
  movementMeta: { color: colors.muted, fontSize: 11, marginTop: 2 },
  movementAmount: { fontWeight: '800', fontSize: 14 },
  expense: { color: colors.expense },
  income: { color: colors.income },
  empty: { color: colors.muted, textAlign: 'center', padding: 16 },
})
