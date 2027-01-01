package ledger

import (
	"testing"
	"time"
)

func TestNormalizeMovementInputDefaultsAndValidation(t *testing.T) {
	input, err := normalizeMovementInput(MovementInput{Amount: 12.345})
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if input.TypeKey != "expense" {
		t.Fatalf("expected default type expense, got %q", input.TypeKey)
	}
	if input.Amount != 12.35 {
		t.Fatalf("expected rounded amount 12.35, got %v", input.Amount)
	}
	if input.OccurredAt == nil {
		t.Fatal("expected default occurred_at")
	}

	for _, amount := range []float64{0, -1} {
		if _, err := normalizeMovementInput(MovementInput{Amount: amount}); err == nil {
			t.Fatalf("expected amount %v to fail validation", amount)
		}
	}
	if _, err := normalizeMovementInput(MovementInput{Amount: 1, TypeKey: "transfer"}); err == nil {
		t.Fatal("expected unsupported movement type to fail")
	}
	now := time.Now().UTC()
	valid, err := normalizeMovementInput(MovementInput{Amount: 1, TypeKey: "income", OccurredAt: &now})
	if err != nil || valid.TypeKey != "income" {
		t.Fatalf("expected income movement to validate, got %+v, %v", valid, err)
	}
}

func TestBudgetStatusAndRemaining(t *testing.T) {
	cases := []struct {
		spent  float64
		limit  float64
		status string
	}{
		{spent: 50, limit: 100, status: "ok"},
		{spent: 80, limit: 100, status: "warning"},
		{spent: 100, limit: 100, status: "exceeded"},
		{spent: 150, limit: 100, status: "exceeded"},
	}
	for _, tc := range cases {
		budget := enrichBudget(Budget{AmountLimit: tc.limit, SpentAmount: tc.spent})
		if budget.Status != tc.status {
			t.Errorf("spent %.2f / %.2f: expected %s, got %s", tc.spent, tc.limit, tc.status, budget.Status)
		}
		if budget.Remaining != roundMoney(tc.limit-tc.spent) {
			t.Errorf("unexpected remaining amount %v", budget.Remaining)
		}
	}
}

func TestNormalizeBudgetInputAcceptsCustomRangeAndTimezone(t *testing.T) {
	input, err := normalizeBudgetInput(BudgetInput{
		Name:        " Quincena ",
		AmountLimit: 2500,
		StartsOn:    "2026-12-01",
		EndsOn:      "2026-12-15",
		Timezone:    "America/Mexico_City",
	})
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if input.Name != "Quincena" || input.StartsOn != "2026-12-01" || input.EndsOn != "2026-12-15" {
		t.Fatalf("unexpected normalized budget: %+v", input)
	}

	if _, err := normalizeBudgetInput(BudgetInput{
		Name: "Invalid", AmountLimit: 100, StartsOn: "2026-12-15", EndsOn: "2026-12-01",
	}); err == nil {
		t.Fatal("expected inverted date range to fail")
	}
	if _, err := normalizeBudgetInput(BudgetInput{
		Name: "Invalid TZ", AmountLimit: 100, StartsOn: "2026-12-01", EndsOn: "2026-12-02", Timezone: "Mars/Olympus",
	}); err == nil {
		t.Fatal("expected invalid timezone to fail")
	}
}

func TestNormalizeDraftInputAllowsPartialDraftWithoutInventedAmount(t *testing.T) {
	id := [16]byte{1}
	input, err := normalizeDraftInput(DraftInput{
		ClientDraftID:   id,
		DedupeKey:       "nu:abc",
		SourceChannel:   "android_notification",
		ParseConfidence: "partial",
	})
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if input.Amount != nil || input.Currency != nil || input.MerchantName != nil {
		t.Fatalf("partial draft must not invent fields: %+v", input)
	}
	if input.OccurredAt.IsZero() {
		t.Fatal("expected occurred_at default")
	}

	if _, err := normalizeDraftInput(DraftInput{
		ClientDraftID: id, DedupeKey: "nu:abc", ParseConfidence: "certain",
	}); err == nil {
		t.Fatal("expected invalid confidence to fail")
	}
}
