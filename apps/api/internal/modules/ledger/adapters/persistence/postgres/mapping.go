package postgres

import (
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgtype"
	ledgerdb "github.com/zchelalo/expense-control-back/internal/db/sqlc/ledger"
	"github.com/zchelalo/expense-control-back/internal/modules/ledger"
	pgutil "github.com/zchelalo/expense-control-back/internal/shared/postgresutil"
)

type accountFields struct {
	ID             pgtype.UUID
	Name           string
	Balance        pgtype.Numeric
	Kind           string
	TrackBalance   bool
	CreditLimit    pgtype.Numeric
	InstitutionKey pgtype.Text
	LastFour       pgtype.Text
	CreatedAt      pgtype.Timestamptz
	UpdatedAt      pgtype.Timestamptz
}

type movementFields struct {
	ID                  pgtype.UUID
	Amount              pgtype.Numeric
	Description         string
	OccurredAt          pgtype.Timestamptz
	CreatedAt           pgtype.Timestamptz
	UpdatedAt           pgtype.Timestamptz
	MovementTypeID      pgtype.UUID
	MovementTypeKey     string
	MovementTypeName    string
	CategoryID          pgtype.UUID
	CategoryName        string
	CategoryIsSystem    bool
	AccountID           pgtype.UUID
	AccountName         string
	AccountIsHidden     bool
	AccountKind         string
	AccountTrackBalance bool
}

type budgetFields struct {
	ID           pgtype.UUID
	Name         string
	AmountLimit  pgtype.Numeric
	StartsOn     pgtype.Date
	EndsOn       pgtype.Date
	Timezone     string
	AccountID    pgtype.UUID
	AccountName  pgtype.Text
	CategoryID   pgtype.UUID
	CategoryName pgtype.Text
	CreatedAt    pgtype.Timestamptz
	UpdatedAt    pgtype.Timestamptz
	SpentAmount  pgtype.Numeric
}

func mapMovement(f movementFields) (ledger.Movement, error) {
	amount, err := numericToFloat(f.Amount)
	if err != nil {
		return ledger.Movement{}, err
	}
	var accountID, accountName *string
	if !f.AccountIsHidden {
		id := uuidFromPG(f.AccountID).String()
		name := f.AccountName
		accountID = &id
		accountName = &name
	}
	return ledger.Movement{
		ID: uuidFromPG(f.ID), Amount: amount, Description: f.Description,
		OccurredAt: timeFromPG(f.OccurredAt), CreatedAt: timeFromPG(f.CreatedAt), UpdatedAt: timeFromPG(f.UpdatedAt),
		MovementTypeID: uuidFromPG(f.MovementTypeID), MovementTypeKey: f.MovementTypeKey,
		MovementTypeName: f.MovementTypeName, CategoryID: uuidFromPG(f.CategoryID),
		CategoryName: f.CategoryName, CategoryIsSystem: f.CategoryIsSystem,
		AccountID: accountID, AccountName: accountName,
		AccountKind: f.AccountKind, AccountTrackBalance: f.AccountTrackBalance,
	}, nil
}

func mapMovementRow(row ledgerdb.GetLedgerMovementRow) (ledger.Movement, error) {
	f := movementFields{
		ID: row.ID, Amount: row.Amount, Description: row.Description,
		OccurredAt: row.OccurredAt, CreatedAt: row.CreatedAt, UpdatedAt: row.UpdatedAt,
		MovementTypeID: row.MovementTypeID, MovementTypeKey: row.MovementTypeKey,
		MovementTypeName: row.MovementTypeName, CategoryID: row.CategoryID,
		CategoryName: row.CategoryName, CategoryIsSystem: row.CategoryIsSystem,
		AccountID: row.AccountID, AccountName: row.AccountName,
		AccountIsHidden: row.AccountIsHidden, AccountKind: row.AccountKind,
		AccountTrackBalance: row.AccountTrackBalance,
	}
	return mapMovement(f)
}

func mapMovementListRow(row ledgerdb.ListLedgerMovementsRow) (ledger.Movement, error) {
	return mapMovement(movementFields{
		ID: row.ID, Amount: row.Amount, Description: row.Description,
		OccurredAt: row.OccurredAt, CreatedAt: row.CreatedAt, UpdatedAt: row.UpdatedAt,
		MovementTypeID: row.MovementTypeID, MovementTypeKey: row.MovementTypeKey,
		MovementTypeName: row.MovementTypeName, CategoryID: row.CategoryID,
		CategoryName: row.CategoryName, CategoryIsSystem: row.CategoryIsSystem,
		AccountID: row.AccountID, AccountName: row.AccountName,
		AccountIsHidden: row.AccountIsHidden, AccountKind: row.AccountKind,
		AccountTrackBalance: row.AccountTrackBalance,
	})
}

func mapBudget(f budgetFields) (ledger.Budget, error) {
	limit, err := numericToFloat(f.AmountLimit)
	if err != nil {
		return ledger.Budget{}, err
	}
	spent, err := numericToFloat(f.SpentAmount)
	if err != nil {
		return ledger.Budget{}, err
	}
	accountID := optionalUUIDText(f.AccountID)
	categoryID := optionalUUIDText(f.CategoryID)
	return ledger.Budget{
		ID: uuidFromPG(f.ID), Name: f.Name, AmountLimit: limit, SpentAmount: spent,
		StartsOn: dateString(f.StartsOn), EndsOn: dateString(f.EndsOn), Timezone: f.Timezone,
		AccountID: accountID, AccountName: optionalText(f.AccountName),
		CategoryID: categoryID, CategoryName: optionalText(f.CategoryName),
		CreatedAt: timeFromPG(f.CreatedAt), UpdatedAt: timeFromPG(f.UpdatedAt),
	}, nil
}

func mapBudgetListRow(row ledgerdb.ListLedgerBudgetsRow) (ledger.Budget, error) {
	return mapBudget(budgetFields{
		ID: row.ID, Name: row.Name, AmountLimit: row.AmountLimit,
		StartsOn: row.StartsOn, EndsOn: row.EndsOn, Timezone: row.Timezone,
		AccountID: row.AccountID, AccountName: row.AccountName,
		CategoryID: row.CategoryID, CategoryName: row.CategoryName,
		CreatedAt: row.CreatedAt, UpdatedAt: row.UpdatedAt, SpentAmount: row.SpentAmount,
	})
}

func mapBudgetRow(row ledgerdb.GetLedgerBudgetRow) (ledger.Budget, error) {
	return mapBudget(budgetFields{
		ID: row.ID, Name: row.Name, AmountLimit: row.AmountLimit,
		StartsOn: row.StartsOn, EndsOn: row.EndsOn, Timezone: row.Timezone,
		AccountID: row.AccountID, AccountName: row.AccountName,
		CategoryID: row.CategoryID, CategoryName: row.CategoryName,
		CreatedAt: row.CreatedAt, UpdatedAt: row.UpdatedAt, SpentAmount: row.SpentAmount,
	})
}

func mapDraftRow(row ledgerdb.GetLedgerDraftByClientOrDedupeRow) (ledger.Draft, error) {
	return mapDraft(row.ID, row.ClientDraftID, row.DedupeKey, row.SourceChannel, row.BankKey,
		row.Amount, row.Currency, row.MerchantName, row.OccurredAt, row.SuggestedAccountID,
		row.SuggestedCategoryID, row.ParseConfidence, row.Status, row.ConfirmedMovementID,
		row.CreatedAt, row.UpdatedAt)
}

func mapDraftByIDRow(row ledgerdb.GetLedgerDraftByIDRow) (ledger.Draft, error) {
	return mapDraft(row.ID, row.ClientDraftID, row.DedupeKey, row.SourceChannel, row.BankKey,
		row.Amount, row.Currency, row.MerchantName, row.OccurredAt, row.SuggestedAccountID,
		row.SuggestedCategoryID, row.ParseConfidence, row.Status, row.ConfirmedMovementID,
		row.CreatedAt, row.UpdatedAt)
}

func mapListDraftRow(row ledgerdb.ListLedgerDraftsRow) (ledger.Draft, error) {
	return mapDraft(row.ID, row.ClientDraftID, row.DedupeKey, row.SourceChannel, row.BankKey,
		row.Amount, row.Currency, row.MerchantName, row.OccurredAt, row.SuggestedAccountID,
		row.SuggestedCategoryID, row.ParseConfidence, row.Status, row.ConfirmedMovementID,
		row.CreatedAt, row.UpdatedAt)
}

func mapInsertDraftRow(row ledgerdb.InsertLedgerDraftRow) (ledger.Draft, error) {
	return mapDraft(row.ID, row.ClientDraftID, row.DedupeKey, row.SourceChannel, row.BankKey,
		row.Amount, row.Currency, row.MerchantName, row.OccurredAt, row.SuggestedAccountID,
		row.SuggestedCategoryID, row.ParseConfidence, row.Status, row.ConfirmedMovementID,
		row.CreatedAt, row.UpdatedAt)
}

func mapUpdateDraftRow(row ledgerdb.UpdateLedgerDraftRow) (ledger.Draft, error) {
	return mapDraft(row.ID, row.ClientDraftID, row.DedupeKey, row.SourceChannel, row.BankKey,
		row.Amount, row.Currency, row.MerchantName, row.OccurredAt, row.SuggestedAccountID,
		row.SuggestedCategoryID, row.ParseConfidence, row.Status, row.ConfirmedMovementID,
		row.CreatedAt, row.UpdatedAt)
}

func mapDraft(
	id, clientID pgtype.UUID,
	dedupeKey, sourceChannel string,
	bankKey pgtype.Text,
	amount pgtype.Numeric,
	currency, merchantName pgtype.Text,
	occurredAt pgtype.Timestamptz,
	suggestedAccountID, suggestedCategoryID pgtype.UUID,
	confidence, status string,
	confirmedMovementID pgtype.UUID,
	createdAt, updatedAt pgtype.Timestamptz,
) (ledger.Draft, error) {
	amountPtr, err := optionalNumericToPtr(amount)
	if err != nil {
		return ledger.Draft{}, err
	}
	return ledger.Draft{
		ID: uuidFromPG(id), ClientDraftID: uuidFromPG(clientID), DedupeKey: dedupeKey,
		SourceChannel: sourceChannel, BankKey: optionalText(bankKey),
		Amount: amountPtr, Currency: optionalText(currency), MerchantName: optionalText(merchantName),
		OccurredAt: timeFromPG(occurredAt), SuggestedAccountID: optionalUUIDText(suggestedAccountID),
		SuggestedCategoryID: optionalUUIDText(suggestedCategoryID), ParseConfidence: confidence,
		Status: status, ConfirmedMovementID: optionalUUIDText(confirmedMovementID),
		CreatedAt: timeFromPG(createdAt), UpdatedAt: timeFromPG(updatedAt),
	}, nil
}

func pgUUID(id uuid.UUID) pgtype.UUID { return pgtype.UUID{Bytes: id, Valid: true} }
func pgOptUUID(id *uuid.UUID) pgtype.UUID {
	if id == nil {
		return pgtype.UUID{Valid: false}
	}
	return pgUUID(*id)
}
func pgTextPtr(value *string) pgtype.Text {
	if value == nil {
		return pgtype.Text{Valid: false}
	}
	return pgtype.Text{String: *value, Valid: true}
}
func pgNumeric(value float64) (pgtype.Numeric, error) { return pgutil.NumericFromFloat64(value) }
func pgNumericPtr(value *float64) (pgtype.Numeric, error) {
	if value == nil {
		return pgtype.Numeric{Valid: false}, nil
	}
	return pgNumeric(*value)
}
func pgTimestamp(value time.Time) pgtype.Timestamptz {
	return pgtype.Timestamptz{Time: value, Valid: true}
}
func pgOptTimestamp(value *time.Time) pgtype.Timestamptz {
	if value == nil {
		return pgtype.Timestamptz{Valid: false}
	}
	return pgTimestamp(*value)
}
func pgDate(value string) (pgtype.Date, error) {
	parsed, err := time.Parse("2006-01-02", value)
	if err != nil {
		return pgtype.Date{}, err
	}
	return pgtype.Date{Time: parsed, Valid: true}, nil
}
func pgOptUUIDString(value *string) (pgtype.UUID, error) {
	if value == nil || *value == "" {
		return pgtype.UUID{Valid: false}, nil
	}
	parsed, err := uuid.Parse(*value)
	if err != nil {
		return pgtype.UUID{}, ledger.FieldError{Field: "id", Message: "invalid UUID"}
	}
	return pgUUID(parsed), nil
}
func pgOptNumericPtr(value *float64) (pgtype.Numeric, error) { return pgNumericPtr(value) }
func uuidFromPG(value pgtype.UUID) uuid.UUID {
	if !value.Valid {
		return uuid.Nil
	}
	return value.Bytes
}
func optionalUUIDText(value pgtype.UUID) *string {
	if !value.Valid {
		return nil
	}
	id := uuidFromPG(value).String()
	return &id
}
func optionalText(value pgtype.Text) *string {
	if !value.Valid || value.String == "" {
		return nil
	}
	v := value.String
	return &v
}
func numericToFloat(value pgtype.Numeric) (float64, error) { return pgutil.NumericToFloat64(value) }
func optionalNumericToPtr(value pgtype.Numeric) (*float64, error) {
	if !value.Valid {
		return nil, nil
	}
	parsed, err := numericToFloat(value)
	if err != nil {
		return nil, err
	}
	return &parsed, nil
}
func timeFromPG(value pgtype.Timestamptz) time.Time {
	if !value.Valid {
		return time.Time{}
	}
	return value.Time.UTC()
}
func dateString(value pgtype.Date) string {
	if !value.Valid {
		return ""
	}
	return value.Time.Format("2006-01-02")
}
func nowUTC() time.Time { return time.Now().UTC() }
