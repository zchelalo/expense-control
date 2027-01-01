package ledger

import (
	"context"
	"time"

	"github.com/google/uuid"
)

type Account struct {
	ID             uuid.UUID `json:"id"`
	Name           string    `json:"name"`
	Balance        float64   `json:"balance"`
	Kind           string    `json:"kind"`
	TrackBalance   bool      `json:"track_balance"`
	CreditLimit    *float64  `json:"credit_limit,omitempty"`
	InstitutionKey *string   `json:"institution_key,omitempty"`
	LastFour       *string   `json:"last_four,omitempty"`
	CreatedAt      time.Time `json:"created_at"`
	UpdatedAt      time.Time `json:"updated_at"`
}

type CreateAccountInput struct {
	Name           string
	Kind           string
	Balance        float64
	CreditLimit    *float64
	InstitutionKey *string
	LastFour       *string
}

type Movement struct {
	ID                  uuid.UUID `json:"id"`
	Amount              float64   `json:"amount"`
	Description         string    `json:"description"`
	OccurredAt          time.Time `json:"occurred_at"`
	CreatedAt           time.Time `json:"created_at"`
	UpdatedAt           time.Time `json:"updated_at"`
	MovementTypeID      uuid.UUID `json:"movement_type_id"`
	MovementTypeKey     string    `json:"movement_type_key"`
	MovementTypeName    string    `json:"movement_type_name"`
	CategoryID          uuid.UUID `json:"category_id"`
	CategoryName        string    `json:"category_name"`
	CategoryIsSystem    bool      `json:"category_is_system"`
	AccountID           *string   `json:"account_id"`
	AccountName         *string   `json:"account_name"`
	AccountKind         string    `json:"account_kind"`
	AccountTrackBalance bool      `json:"account_track_balance"`
}

type MovementFilter struct {
	AccountID  *uuid.UUID
	CategoryID *uuid.UUID
	DateFrom   *time.Time
	DateTo     *time.Time
	Limit      int
}

type MovementInput struct {
	Amount      float64
	TypeKey     string
	AccountID   *uuid.UUID
	CategoryID  *uuid.UUID
	Description string
	OccurredAt  *time.Time
}

type MovementPatch struct {
	Amount      *float64
	AccountID   *string
	CategoryID  *string
	Description *string
	OccurredAt  *time.Time
}

type Budget struct {
	ID           uuid.UUID `json:"id"`
	Name         string    `json:"name"`
	AmountLimit  float64   `json:"amount_limit"`
	SpentAmount  float64   `json:"spent_amount"`
	Remaining    float64   `json:"remaining_amount"`
	Percentage   float64   `json:"percentage_used"`
	Status       string    `json:"status"`
	StartsOn     string    `json:"starts_on"`
	EndsOn       string    `json:"ends_on"`
	Timezone     string    `json:"timezone"`
	AccountID    *string   `json:"account_id,omitempty"`
	AccountName  *string   `json:"account_name,omitempty"`
	CategoryID   *string   `json:"category_id,omitempty"`
	CategoryName *string   `json:"category_name,omitempty"`
	CreatedAt    time.Time `json:"created_at"`
	UpdatedAt    time.Time `json:"updated_at"`
}

type BudgetInput struct {
	Name        string
	AmountLimit float64
	StartsOn    string
	EndsOn      string
	Timezone    string
	AccountID   *uuid.UUID
	CategoryID  *uuid.UUID
}

type Draft struct {
	ID                  uuid.UUID `json:"id"`
	ClientDraftID       uuid.UUID `json:"client_draft_id"`
	DedupeKey           string    `json:"dedupe_key"`
	SourceChannel       string    `json:"source_channel"`
	BankKey             *string   `json:"bank_key,omitempty"`
	Amount              *float64  `json:"amount,omitempty"`
	Currency            *string   `json:"currency,omitempty"`
	MerchantName        *string   `json:"merchant_name,omitempty"`
	OccurredAt          time.Time `json:"occurred_at"`
	SuggestedAccountID  *string   `json:"suggested_account_id,omitempty"`
	SuggestedCategoryID *string   `json:"suggested_category_id,omitempty"`
	ParseConfidence     string    `json:"parse_confidence"`
	Status              string    `json:"status"`
	ConfirmedMovementID *string   `json:"confirmed_movement_id,omitempty"`
	CreatedAt           time.Time `json:"created_at"`
	UpdatedAt           time.Time `json:"updated_at"`
}

type DraftInput struct {
	ClientDraftID       uuid.UUID
	DedupeKey           string
	SourceChannel       string
	BankKey             *string
	Amount              *float64
	Currency            *string
	MerchantName        *string
	OccurredAt          time.Time
	SuggestedAccountID  *uuid.UUID
	SuggestedCategoryID *uuid.UUID
	ParseConfidence     string
}

type DraftPatch struct {
	Amount              *float64
	MerchantName        *string
	OccurredAt          *time.Time
	SuggestedAccountID  *string
	SuggestedCategoryID *string
	ParseConfidence     *string
}

type Store interface {
	ListAccounts(ctx context.Context, userID uuid.UUID) ([]Account, error)
	CreateAccount(ctx context.Context, userID uuid.UUID, input CreateAccountInput) (Account, error)

	ListMovements(ctx context.Context, userID uuid.UUID, filter MovementFilter) ([]Movement, error)
	CreateMovement(ctx context.Context, userID uuid.UUID, input MovementInput) (Movement, error)
	GetMovement(ctx context.Context, userID, id uuid.UUID) (Movement, error)
	UpdateMovement(ctx context.Context, userID, id uuid.UUID, patch MovementPatch) (Movement, error)
	DeleteMovement(ctx context.Context, userID, id uuid.UUID) error

	ListBudgets(ctx context.Context, userID uuid.UUID) ([]Budget, error)
	GetBudget(ctx context.Context, userID, id uuid.UUID) (Budget, error)
	CreateBudget(ctx context.Context, userID uuid.UUID, input BudgetInput) (Budget, error)
	UpdateBudget(ctx context.Context, userID, id uuid.UUID, input BudgetInput) (Budget, error)
	DeleteBudget(ctx context.Context, userID, id uuid.UUID) error

	ListDrafts(ctx context.Context, userID uuid.UUID, status string, limit int) ([]Draft, error)
	UpsertDraft(ctx context.Context, userID uuid.UUID, input DraftInput) (Draft, error)
	UpdateDraft(ctx context.Context, userID, id uuid.UUID, patch DraftPatch) (Draft, error)
	ConfirmDraft(ctx context.Context, userID, id uuid.UUID) (Movement, error)
	DismissDraft(ctx context.Context, userID, id uuid.UUID) error
}
