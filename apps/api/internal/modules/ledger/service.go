package ledger

import (
	"context"
	"math"
	"regexp"
	"strings"
	"time"
	_ "time/tzdata"

	"github.com/google/uuid"
)

var lastFourPattern = regexp.MustCompile(`^[0-9]{4}$`)

type Service struct {
	store Store
}

func NewService(store Store) *Service {
	return &Service{store: store}
}

func (s *Service) ListAccounts(ctx context.Context, userID uuid.UUID) ([]Account, error) {
	return s.store.ListAccounts(ctx, userID)
}

func (s *Service) CreateAccount(ctx context.Context, userID uuid.UUID, input CreateAccountInput) (Account, error) {
	input.Name = strings.TrimSpace(input.Name)
	if input.Name == "" || len(input.Name) > 50 {
		return Account{}, FieldError{Field: "name", Message: "must be between 1 and 50 characters"}
	}
	input.Kind = strings.TrimSpace(input.Kind)
	if input.Kind == "" {
		input.Kind = "debit_cash"
	}
	switch input.Kind {
	case "debit_cash", "credit_card", "tracking_only":
	default:
		return Account{}, FieldError{Field: "kind", Message: "must be debit_cash, credit_card or tracking_only"}
	}
	if input.CreditLimit != nil && *input.CreditLimit < 0 {
		return Account{}, FieldError{Field: "credit_limit", Message: "must be zero or greater"}
	}
	if input.LastFour != nil {
		value := strings.TrimSpace(*input.LastFour)
		if value == "" {
			input.LastFour = nil
		} else if !lastFourPattern.MatchString(value) {
			return Account{}, FieldError{Field: "last_four", Message: "must contain exactly four digits"}
		} else {
			input.LastFour = &value
		}
	}
	if input.InstitutionKey != nil {
		value := strings.ToLower(strings.TrimSpace(*input.InstitutionKey))
		if value == "" {
			input.InstitutionKey = nil
		} else if len(value) > 30 {
			return Account{}, FieldError{Field: "institution_key", Message: "must be at most 30 characters"}
		} else {
			input.InstitutionKey = &value
		}
	}
	if input.Kind != "credit_card" {
		input.CreditLimit = nil
	}
	input.Balance = roundMoney(input.Balance)
	return s.store.CreateAccount(ctx, userID, input)
}

func (s *Service) ListMovements(ctx context.Context, userID uuid.UUID, filter MovementFilter) ([]Movement, error) {
	if filter.Limit <= 0 {
		filter.Limit = 100
	}
	if filter.Limit > 500 {
		filter.Limit = 500
	}
	return s.store.ListMovements(ctx, userID, filter)
}

func (s *Service) CreateMovement(ctx context.Context, userID uuid.UUID, input MovementInput) (Movement, error) {
	normalized, err := normalizeMovementInput(input)
	if err != nil {
		return Movement{}, err
	}
	return s.store.CreateMovement(ctx, userID, normalized)
}

func normalizeMovementInput(input MovementInput) (MovementInput, error) {
	if math.IsNaN(input.Amount) || math.IsInf(input.Amount, 0) || input.Amount <= 0 {
		return MovementInput{}, FieldError{Field: "amount", Message: "must be greater than zero"}
	}
	input.Amount = roundMoney(input.Amount)
	input.TypeKey = strings.ToLower(strings.TrimSpace(input.TypeKey))
	if input.TypeKey == "" {
		input.TypeKey = "expense"
	}
	if input.TypeKey != "expense" && input.TypeKey != "income" {
		return MovementInput{}, FieldError{Field: "type", Message: "must be expense or income"}
	}
	input.Description = strings.TrimSpace(input.Description)
	if len(input.Description) > 500 {
		return MovementInput{}, FieldError{Field: "description", Message: "must be at most 500 characters"}
	}
	if input.OccurredAt == nil {
		now := time.Now().UTC()
		input.OccurredAt = &now
	} else {
		value := input.OccurredAt.UTC()
		input.OccurredAt = &value
	}
	return input, nil
}

func (s *Service) GetMovement(ctx context.Context, userID, id uuid.UUID) (Movement, error) {
	return s.store.GetMovement(ctx, userID, id)
}

func (s *Service) UpdateMovement(ctx context.Context, userID, id uuid.UUID, patch MovementPatch) (Movement, error) {
	if patch.Amount != nil {
		if math.IsNaN(*patch.Amount) || math.IsInf(*patch.Amount, 0) || *patch.Amount <= 0 {
			return Movement{}, FieldError{Field: "amount", Message: "must be greater than zero"}
		}
		value := roundMoney(*patch.Amount)
		patch.Amount = &value
	}
	if patch.Description != nil {
		value := strings.TrimSpace(*patch.Description)
		if len(value) > 500 {
			return Movement{}, FieldError{Field: "description", Message: "must be at most 500 characters"}
		}
		patch.Description = &value
	}
	if patch.OccurredAt != nil {
		value := patch.OccurredAt.UTC()
		patch.OccurredAt = &value
	}
	return s.store.UpdateMovement(ctx, userID, id, patch)
}

func (s *Service) DeleteMovement(ctx context.Context, userID, id uuid.UUID) error {
	return s.store.DeleteMovement(ctx, userID, id)
}

func (s *Service) ListBudgets(ctx context.Context, userID uuid.UUID) ([]Budget, error) {
	budgets, err := s.store.ListBudgets(ctx, userID)
	if err != nil {
		return nil, err
	}
	for i := range budgets {
		budgets[i] = enrichBudget(budgets[i])
	}
	return budgets, nil
}

func (s *Service) GetBudget(ctx context.Context, userID, id uuid.UUID) (Budget, error) {
	budget, err := s.store.GetBudget(ctx, userID, id)
	if err != nil {
		return Budget{}, err
	}
	return enrichBudget(budget), nil
}

func (s *Service) CreateBudget(ctx context.Context, userID uuid.UUID, input BudgetInput) (Budget, error) {
	normalized, err := normalizeBudgetInput(input)
	if err != nil {
		return Budget{}, err
	}
	budget, err := s.store.CreateBudget(ctx, userID, normalized)
	if err != nil {
		return Budget{}, err
	}
	return enrichBudget(budget), nil
}

func (s *Service) UpdateBudget(ctx context.Context, userID, id uuid.UUID, input BudgetInput) (Budget, error) {
	normalized, err := normalizeBudgetInput(input)
	if err != nil {
		return Budget{}, err
	}
	budget, err := s.store.UpdateBudget(ctx, userID, id, normalized)
	if err != nil {
		return Budget{}, err
	}
	return enrichBudget(budget), nil
}

func (s *Service) DeleteBudget(ctx context.Context, userID, id uuid.UUID) error {
	return s.store.DeleteBudget(ctx, userID, id)
}

func normalizeBudgetInput(input BudgetInput) (BudgetInput, error) {
	input.Name = strings.TrimSpace(input.Name)
	if input.Name == "" || len(input.Name) > 80 {
		return BudgetInput{}, FieldError{Field: "name", Message: "must be between 1 and 80 characters"}
	}
	if math.IsNaN(input.AmountLimit) || math.IsInf(input.AmountLimit, 0) || input.AmountLimit <= 0 {
		return BudgetInput{}, FieldError{Field: "amount_limit", Message: "must be greater than zero"}
	}
	input.AmountLimit = roundMoney(input.AmountLimit)
	start, err := time.Parse("2006-01-02", input.StartsOn)
	if err != nil {
		return BudgetInput{}, FieldError{Field: "starts_on", Message: "must use YYYY-MM-DD"}
	}
	end, err := time.Parse("2006-01-02", input.EndsOn)
	if err != nil {
		return BudgetInput{}, FieldError{Field: "ends_on", Message: "must use YYYY-MM-DD"}
	}
	if end.Before(start) {
		return BudgetInput{}, FieldError{Field: "ends_on", Message: "must be on or after starts_on"}
	}
	input.StartsOn = start.Format("2006-01-02")
	input.EndsOn = end.Format("2006-01-02")
	input.Timezone = strings.TrimSpace(input.Timezone)
	if input.Timezone == "" {
		input.Timezone = "America/Mexico_City"
	}
	if _, err := time.LoadLocation(input.Timezone); err != nil {
		return BudgetInput{}, FieldError{Field: "timezone", Message: "must be a valid IANA timezone"}
	}
	return input, nil
}

func enrichBudget(budget Budget) Budget {
	budget.SpentAmount = roundMoney(budget.SpentAmount)
	budget.Remaining = roundMoney(budget.AmountLimit - budget.SpentAmount)
	if budget.AmountLimit > 0 {
		budget.Percentage = math.Round((budget.SpentAmount/budget.AmountLimit)*10000) / 100
	}
	switch {
	case budget.Percentage >= 100:
		budget.Status = "exceeded"
	case budget.Percentage >= 80:
		budget.Status = "warning"
	default:
		budget.Status = "ok"
	}
	return budget
}

func (s *Service) ListDrafts(ctx context.Context, userID uuid.UUID, status string, limit int) ([]Draft, error) {
	if limit <= 0 {
		limit = 100
	}
	if limit > 200 {
		limit = 200
	}
	status = strings.ToLower(strings.TrimSpace(status))
	if status != "" && status != "pending" && status != "confirmed" && status != "dismissed" {
		return nil, FieldError{Field: "status", Message: "must be pending, confirmed or dismissed"}
	}
	return s.store.ListDrafts(ctx, userID, status, limit)
}

func (s *Service) UpsertDraft(ctx context.Context, userID uuid.UUID, input DraftInput) (Draft, error) {
	normalized, err := normalizeDraftInput(input)
	if err != nil {
		return Draft{}, err
	}
	return s.store.UpsertDraft(ctx, userID, normalized)
}

func normalizeDraftInput(input DraftInput) (DraftInput, error) {
	if input.ClientDraftID == uuid.Nil {
		return DraftInput{}, FieldError{Field: "client_draft_id", Message: "is required"}
	}
	input.DedupeKey = strings.TrimSpace(input.DedupeKey)
	if input.DedupeKey == "" || len(input.DedupeKey) > 128 {
		return DraftInput{}, FieldError{Field: "dedupe_key", Message: "must be between 1 and 128 characters"}
	}
	input.SourceChannel = strings.TrimSpace(input.SourceChannel)
	if input.SourceChannel == "" {
		input.SourceChannel = "android_notification"
	}
	if input.SourceChannel != "android_notification" && input.SourceChannel != "manual_quick" {
		return DraftInput{}, FieldError{Field: "source_channel", Message: "must be android_notification or manual_quick"}
	}
	if input.Amount != nil {
		if math.IsNaN(*input.Amount) || math.IsInf(*input.Amount, 0) || *input.Amount <= 0 {
			return DraftInput{}, FieldError{Field: "amount", Message: "must be greater than zero"}
		}
		value := roundMoney(*input.Amount)
		input.Amount = &value
	}
	if input.Currency != nil {
		value := strings.ToUpper(strings.TrimSpace(*input.Currency))
		if len(value) != 3 {
			return DraftInput{}, FieldError{Field: "currency", Message: "must be a 3-letter code"}
		}
		input.Currency = &value
	}
	if input.MerchantName != nil {
		value := strings.TrimSpace(*input.MerchantName)
		if value == "" {
			input.MerchantName = nil
		} else if len(value) > 200 {
			return DraftInput{}, FieldError{Field: "merchant_name", Message: "must be at most 200 characters"}
		} else {
			input.MerchantName = &value
		}
	}
	input.ParseConfidence = strings.TrimSpace(input.ParseConfidence)
	if input.ParseConfidence == "" {
		input.ParseConfidence = "partial"
	}
	if input.ParseConfidence != "high" && input.ParseConfidence != "partial" && input.ParseConfidence != "manual" {
		return DraftInput{}, FieldError{Field: "parse_confidence", Message: "must be high, partial or manual"}
	}
	if input.OccurredAt.IsZero() {
		input.OccurredAt = time.Now().UTC()
	} else {
		input.OccurredAt = input.OccurredAt.UTC()
	}
	return input, nil
}

func (s *Service) UpdateDraft(ctx context.Context, userID, id uuid.UUID, patch DraftPatch) (Draft, error) {
	if patch.Amount != nil {
		if math.IsNaN(*patch.Amount) || math.IsInf(*patch.Amount, 0) || *patch.Amount <= 0 {
			return Draft{}, FieldError{Field: "amount", Message: "must be greater than zero"}
		}
		value := roundMoney(*patch.Amount)
		patch.Amount = &value
	}
	if patch.MerchantName != nil {
		value := strings.TrimSpace(*patch.MerchantName)
		if len(value) > 200 {
			return Draft{}, FieldError{Field: "merchant_name", Message: "must be at most 200 characters"}
		}
		patch.MerchantName = &value
	}
	if patch.ParseConfidence != nil {
		value := strings.TrimSpace(*patch.ParseConfidence)
		if value != "high" && value != "partial" && value != "manual" {
			return Draft{}, FieldError{Field: "parse_confidence", Message: "must be high, partial or manual"}
		}
		patch.ParseConfidence = &value
	}
	if patch.OccurredAt != nil {
		value := patch.OccurredAt.UTC()
		patch.OccurredAt = &value
	}
	return s.store.UpdateDraft(ctx, userID, id, patch)
}

func (s *Service) ConfirmDraft(ctx context.Context, userID, id uuid.UUID) (Movement, error) {
	return s.store.ConfirmDraft(ctx, userID, id)
}

func (s *Service) DismissDraft(ctx context.Context, userID, id uuid.UUID) error {
	return s.store.DismissDraft(ctx, userID, id)
}

func roundMoney(value float64) float64 {
	return math.Round(value*100) / 100
}
