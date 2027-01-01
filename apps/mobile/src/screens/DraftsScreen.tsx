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
import { confirmDraft, dismissDraft, updateDraft } from '../api/client'
import { colors, dateLabel, money } from '../theme'
import type { Account, Category, Draft } from '../types'

interface DraftsScreenProps {
  drafts: Draft[]
  accounts: Account[]
  categories: Category[]
  onChanged: () => void
  onMessage: (message: string) => void
}

export function DraftsScreen({
  drafts,
  accounts,
  categories,
  onChanged,
  onMessage,
}: DraftsScreenProps) {
  if (drafts.length === 0) {
    return (
      <View style={styles.empty}>
        <Text style={styles.emptyTitle}>Nada pendiente por revisar</Text>
        <Text style={styles.emptyBody}>
          Los cargos detectados con tu permiso aparecerán aquí. Nada se
          contabiliza hasta que confirmes.
        </Text>
      </View>
    )
  }
  return (
    <View style={styles.wrap}>
      {drafts.map((draft) => (
        <DraftCard
          key={draft.id}
          draft={draft}
          accounts={accounts}
          categories={categories}
          onChanged={onChanged}
          onMessage={onMessage}
        />
      ))}
    </View>
  )
}

function DraftCard({
  draft,
  accounts,
  categories,
  onChanged,
  onMessage,
}: {
  draft: Draft
  accounts: Account[]
  categories: Category[]
  onChanged: () => void
  onMessage: (message: string) => void
}) {
  const [amount, setAmount] = useState(
    draft.amount != null ? String(draft.amount) : '',
  )
  const [merchant, setMerchant] = useState(draft.merchant_name ?? '')
  const [categoryId, setCategoryId] = useState(
    draft.suggested_category_id ?? '',
  )
  const [accountId, setAccountId] = useState(draft.suggested_account_id ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const save = async () => {
    setError('')
    const numeric = Number(amount)
    if (!Number.isFinite(numeric) || numeric <= 0) {
      setError('Completa el monto para confirmar.')
      return
    }
    setBusy(true)
    try {
      await updateDraft(draft.id, {
        amount: numeric,
        merchant_name: merchant.trim(),
        occurred_at: draft.occurred_at,
        suggested_account_id: accountId,
        suggested_category_id: categoryId,
      })
      await confirmDraft(draft.id)
      onMessage('Gasto confirmado y contabilizado.')
      onChanged()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo confirmar.')
    } finally {
      setBusy(false)
    }
  }

  const discard = async () => {
    setBusy(true)
    setError('')
    try {
      await dismissDraft(draft.id)
      onMessage('Borrador descartado.')
      onChanged()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo descartar.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <View style={styles.card}>
      <View style={styles.head}>
        <View style={{ flex: 1 }}>
          <Text style={styles.bank}>
            {(draft.bank_key ?? 'Borrador').toUpperCase()} ·{' '}
            {draft.parse_confidence === 'high'
              ? 'Lectura completa'
              : draft.parse_confidence === 'partial'
                ? 'Faltan datos'
                : 'Captura manual'}
          </Text>
          <Text style={styles.title}>
            {merchant || 'Cargo detectado'}
            {draft.amount != null ? ` · ${money(draft.amount)}` : ''}
          </Text>
          <Text style={styles.meta}>
            {dateLabel(draft.occurred_at)} · sin contar hasta confirmar
          </Text>
        </View>
      </View>

      <Text style={styles.label}>Monto</Text>
      <TextInput
        style={styles.input}
        value={amount}
        onChangeText={setAmount}
        keyboardType='decimal-pad'
        placeholder='0.00'
        placeholderTextColor={colors.muted}
      />
      <Text style={styles.label}>Comercio o nota</Text>
      <TextInput
        style={styles.input}
        value={merchant}
        onChangeText={setMerchant}
        placeholder='Ej. Super, café'
        placeholderTextColor={colors.muted}
      />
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

      {error ? <Text style={styles.error}>{error}</Text> : null}
      <View style={styles.actions}>
        <Pressable
          style={[styles.primary, busy && styles.disabled]}
          onPress={() => void save()}
          disabled={busy}
        >
          {busy ? (
            <ActivityIndicator color='white' />
          ) : (
            <Text style={styles.primaryText}>Guardar y confirmar</Text>
          )}
        </Pressable>
        <Pressable
          style={[styles.secondary, busy && styles.disabled]}
          onPress={() => void discard()}
          disabled={busy}
        >
          <Text style={styles.secondaryText}>Descartar</Text>
        </Pressable>
      </View>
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
  empty: {
    padding: 20,
    borderRadius: 16,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    gap: 6,
  },
  emptyTitle: { fontSize: 16, fontWeight: '800', color: colors.ink },
  emptyBody: { color: colors.muted, lineHeight: 20 },
  card: {
    gap: 8,
    padding: 15,
    borderRadius: 18,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
  },
  head: { flexDirection: 'row', gap: 8 },
  bank: {
    color: colors.brand,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  title: { fontSize: 17, fontWeight: '800', color: colors.ink, marginTop: 2 },
  meta: { color: colors.muted, fontSize: 12, marginTop: 2 },
  label: { color: colors.muted, fontSize: 12, fontWeight: '700', marginTop: 4 },
  input: {
    minHeight: 44,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: 12,
    color: colors.ink,
    backgroundColor: 'white',
  },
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
  actions: { gap: 8, marginTop: 4 },
  primary: {
    minHeight: 44,
    borderRadius: 11,
    backgroundColor: colors.brand,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryText: { color: 'white', fontWeight: '800' },
  secondary: {
    minHeight: 40,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryText: { color: colors.expense, fontWeight: '700' },
  disabled: { opacity: 0.6 },
  error: { color: colors.expense, fontWeight: '600' },
})
