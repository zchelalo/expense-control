import { StyleSheet, Text, View } from 'react-native'
import { budgetStatus, colors, money } from '../theme'
import type { Budget } from '../types'

export function BudgetsScreen({ budgets }: { budgets: Budget[] }) {
  if (budgets.length === 0) {
    return (
      <View style={styles.emptyCard}>
        <Text style={styles.emptyTitle}>Sin presupuestos todavía</Text>
        <Text style={styles.emptyBody}>
          Crea presupuestos con fechas personalizadas desde la web. Aquí verás
          su avance en cuanto existan.
        </Text>
      </View>
    )
  }

  return (
    <View style={styles.wrap}>
      {budgets.map((budget) => {
        const width = Math.min(100, budget.percentage_used)
        const barColor =
          budget.status === 'exceeded'
            ? colors.expense
            : budget.status === 'warning'
              ? colors.warning
              : colors.brand
        return (
          <View key={budget.id} style={styles.card}>
            <View style={styles.head}>
              <View style={{ flex: 1 }}>
                <Text style={styles.title}>{budget.name}</Text>
                <Text style={styles.meta}>
                  {budget.starts_on} → {budget.ends_on}
                  {budget.account_name ? ` · ${budget.account_name}` : ''}
                  {budget.category_name ? ` · ${budget.category_name}` : ''}
                </Text>
              </View>
              <View
                style={[
                  styles.badge,
                  budget.status === 'exceeded' && styles.badgeDanger,
                  budget.status === 'warning' && styles.badgeWarning,
                ]}
              >
                <Text style={styles.badgeText}>
                  {budgetStatus(budget.status)}
                </Text>
              </View>
            </View>
            <Text style={styles.amount}>
              {money(budget.spent_amount)}{' '}
              <Text style={styles.limit}>de {money(budget.amount_limit)}</Text>
            </Text>
            <View style={styles.track}>
              <View
                style={[
                  styles.fill,
                  { width: `${width}%`, backgroundColor: barColor },
                ]}
              />
            </View>
            <Text style={styles.meta}>
              {budget.percentage_used.toFixed(0)}% usado ·{' '}
              {budget.remaining_amount >= 0
                ? `${money(budget.remaining_amount)} disponibles`
                : `${money(Math.abs(budget.remaining_amount))} sobre el límite`}
            </Text>
          </View>
        )
      })}
    </View>
  )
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
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  title: { fontSize: 16, fontWeight: '800', color: colors.ink },
  meta: { color: colors.muted, fontSize: 12 },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: colors.brandSoft,
  },
  badgeWarning: { backgroundColor: colors.warningSoft },
  badgeDanger: { backgroundColor: colors.dangerSoft },
  badgeText: { color: colors.ink, fontSize: 10, fontWeight: '800' },
  amount: { fontSize: 22, fontWeight: '800', color: colors.ink },
  limit: { fontSize: 13, fontWeight: '500', color: colors.muted },
  track: {
    height: 8,
    borderRadius: 999,
    backgroundColor: colors.bg,
    overflow: 'hidden',
  },
  fill: { height: '100%', borderRadius: 999 },
  emptyCard: {
    padding: 20,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    gap: 6,
  },
  emptyTitle: { fontWeight: '800', color: colors.ink, fontSize: 16 },
  emptyBody: { color: colors.muted, lineHeight: 20 },
})
