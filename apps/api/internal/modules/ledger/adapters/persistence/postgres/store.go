package postgres

import (
	"context"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgtype"
	"github.com/jackc/pgx/v5/pgxpool"
	ledgerdb "github.com/zchelalo/expense-control-back/internal/db/sqlc/ledger"
	"github.com/zchelalo/expense-control-back/internal/modules/ledger"
)

type Store struct {
	db *pgxpool.Pool
	q  *ledgerdb.Queries
}

func NewStore(db *pgxpool.Pool) *Store {
	return &Store{db: db, q: ledgerdb.New(db)}
}

func (s *Store) withTx(ctx context.Context, fn func(*ledgerdb.Queries) error) error {
	tx, err := s.db.BeginTx(ctx, pgx.TxOptions{})
	if err != nil {
		return err
	}
	defer func() { _ = tx.Rollback(ctx) }()
	if err := fn(s.q.WithTx(tx)); err != nil {
		return err
	}
	return tx.Commit(ctx)
}

func (s *Store) ListAccounts(ctx context.Context, userID uuid.UUID) ([]ledger.Account, error) {
	rows, err := s.q.ListVisibleAccounts(ctx, pgUUID(userID))
	if err != nil {
		return nil, err
	}
	accounts := make([]ledger.Account, 0, len(rows))
	for _, row := range rows {
		account, err := mapAccount(accountFields{
			ID: row.ID, Name: row.Name, Balance: row.Balance, Kind: row.Kind,
			TrackBalance: row.TrackBalance, CreditLimit: row.CreditLimit,
			InstitutionKey: row.InstitutionKey, LastFour: row.LastFour,
			CreatedAt: row.CreatedAt, UpdatedAt: row.UpdatedAt,
		})
		if err != nil {
			return nil, err
		}
		accounts = append(accounts, account)
	}
	return accounts, nil
}

func (s *Store) CreateAccount(ctx context.Context, userID uuid.UUID, input ledger.CreateAccountInput) (ledger.Account, error) {
	now := nowUTC()
	balance, err := pgNumeric(input.Balance)
	if err != nil {
		return ledger.Account{}, err
	}
	creditLimit, err := pgNumericPtr(input.CreditLimit)
	if err != nil {
		return ledger.Account{}, err
	}
	id := uuid.New()
	if err := s.q.CreateLedgerAccount(ctx, ledgerdb.CreateLedgerAccountParams{
		ID:             pgUUID(id),
		Name:           input.Name,
		Balance:        balance,
		UserID:         pgUUID(userID),
		Kind:           input.Kind,
		TrackBalance:   input.Kind != "tracking_only",
		CreditLimit:    creditLimit,
		InstitutionKey: pgTextPtr(input.InstitutionKey),
		LastFour:       pgTextPtr(input.LastFour),
		IsHidden:       false,
		CreatedAt:      pgTimestamp(now),
		UpdatedAt:      pgTimestamp(now),
	}); err != nil {
		return ledger.Account{}, err
	}
	return ledger.Account{
		ID: id, Name: input.Name, Balance: input.Balance, Kind: input.Kind,
		TrackBalance: input.Kind != "tracking_only", CreditLimit: input.CreditLimit,
		InstitutionKey: input.InstitutionKey, LastFour: input.LastFour,
		CreatedAt: now, UpdatedAt: now,
	}, nil
}

func mapAccount(f accountFields) (ledger.Account, error) {
	balance, err := numericToFloat(f.Balance)
	if err != nil {
		return ledger.Account{}, err
	}
	creditLimit, err := optionalNumericToPtr(f.CreditLimit)
	if err != nil {
		return ledger.Account{}, err
	}
	return ledger.Account{
		ID:             uuidFromPG(f.ID),
		Name:           f.Name,
		Balance:        balance,
		Kind:           f.Kind,
		TrackBalance:   f.TrackBalance,
		CreditLimit:    creditLimit,
		InstitutionKey: optionalText(f.InstitutionKey),
		LastFour:       optionalText(f.LastFour),
		CreatedAt:      timeFromPG(f.CreatedAt),
		UpdatedAt:      timeFromPG(f.UpdatedAt),
	}, nil
}

func ensureHiddenAccount(ctx context.Context, q *ledgerdb.Queries, userID uuid.UUID) (uuid.UUID, error) {
	row, err := q.GetHiddenAccount(ctx, pgUUID(userID))
	if err == nil {
		return uuidFromPG(row.ID), nil
	}
	if err != pgx.ErrNoRows {
		return uuid.Nil, err
	}
	now := nowUTC()
	id := uuid.New()
	zero, err := pgNumeric(0)
	if err != nil {
		return uuid.Nil, err
	}
	if err := q.CreateLedgerAccount(ctx, ledgerdb.CreateLedgerAccountParams{
		ID:             pgUUID(id),
		Name:           "Sin cuenta",
		Balance:        zero,
		UserID:         pgUUID(userID),
		Kind:           "unassigned",
		TrackBalance:   false,
		CreditLimit:    pgtype.Numeric{Valid: false},
		InstitutionKey: pgtype.Text{Valid: false},
		LastFour:       pgtype.Text{Valid: false},
		IsHidden:       true,
		CreatedAt:      pgTimestamp(now),
		UpdatedAt:      pgTimestamp(now),
	}); err != nil {
		return uuid.Nil, err
	}
	return id, nil
}

func ensureUncategorized(ctx context.Context, q *ledgerdb.Queries, userID uuid.UUID) (uuid.UUID, error) {
	const name = "Sin categoría"
	now := nowUTC()
	categoryID := uuid.New()
	row, err := q.GetPlainCategoryByName(ctx, name)
	if err == pgx.ErrNoRows {
		created, ensureErr := q.EnsurePlainCategory(ctx, ledgerdb.EnsurePlainCategoryParams{
			ID:        pgUUID(categoryID),
			Name:      name,
			CreatedAt: pgTimestamp(now),
			UpdatedAt: pgTimestamp(now),
			DeletedAt: pgtype.Timestamptz{Valid: false},
		})
		if ensureErr != nil {
			return uuid.Nil, ensureErr
		}
		categoryID = uuidFromPG(created.ID)
	} else if err != nil {
		return uuid.Nil, err
	} else {
		categoryID = uuidFromPG(row.ID)
	}
	if err := q.EnsureUserCategory(ctx, ledgerdb.EnsureUserCategoryParams{
		UserID:     pgUUID(userID),
		CategoryID: pgUUID(categoryID),
		CreatedAt:  pgTimestamp(now),
		UpdatedAt:  pgTimestamp(now),
		DeletedAt:  pgtype.Timestamptz{Valid: false},
	}); err != nil {
		return uuid.Nil, err
	}
	return categoryID, nil
}

func resolveMovementAccount(ctx context.Context, q *ledgerdb.Queries, userID uuid.UUID, accountID *uuid.UUID) (uuid.UUID, bool, error) {
	if accountID == nil {
		id, err := ensureHiddenAccount(ctx, q, userID)
		return id, true, err
	}
	account, err := q.GetLedgerAccount(ctx, ledgerdb.GetLedgerAccountParams{
		ID: pgUUID(*accountID), UserID: pgUUID(userID),
	})
	if err == pgx.ErrNoRows {
		return uuid.Nil, false, ledger.FieldError{Field: "account_id", Message: "account not found"}
	}
	if err != nil {
		return uuid.Nil, false, err
	}
	if account.IsHidden {
		id, err := ensureHiddenAccount(ctx, q, userID)
		return id, true, err
	}
	return *accountID, false, nil
}

func resolveMovementCategory(ctx context.Context, q *ledgerdb.Queries, userID uuid.UUID, categoryID *uuid.UUID) (uuid.UUID, error) {
	if categoryID == nil {
		return ensureUncategorized(ctx, q, userID)
	}
	row, err := q.GetUserCategoryForLedger(ctx, ledgerdb.GetUserCategoryForLedgerParams{
		UserID: pgUUID(userID), CategoryID: pgUUID(*categoryID),
	})
	if err == pgx.ErrNoRows {
		return uuid.Nil, ledger.FieldError{Field: "category_id", Message: "category not found"}
	}
	if err != nil {
		return uuid.Nil, err
	}
	return uuidFromPG(row.ID), nil
}

func applyBalanceDelta(ctx context.Context, q *ledgerdb.Queries, userID, accountID uuid.UUID, delta float64, hidden bool, now time.Time) error {
	if hidden {
		return nil
	}
	numeric, err := pgNumeric(delta)
	if err != nil {
		return err
	}
	_, err = q.AdjustLedgerAccountBalance(ctx, ledgerdb.AdjustLedgerAccountBalanceParams{
		Delta: numeric, UpdatedAt: pgTimestamp(now), ID: pgUUID(accountID), UserID: pgUUID(userID),
	})
	return err
}

func signedAmount(typeKey string, amount float64) float64 {
	if typeKey == "expense" {
		return -amount
	}
	return amount
}
