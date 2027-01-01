package domain

type Balance struct{ value float64 }

// NewBalance accepts negative values: recording an expense must never be
// blocked by the current account balance. Negative balances are surfaced in
// the UI as "Por conciliar".
func NewBalance(v float64) (Balance, error) {
	return Balance{value: v}, nil
}

func (b Balance) Float64() float64 { return b.value }
