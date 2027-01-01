package postgres

import (
	"context"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	ledgerdb "github.com/zchelalo/expense-control-back/internal/db/sqlc/ledger"
	"github.com/zchelalo/expense-control-back/internal/modules/ledger"
)

func (s *Store) ListBudgets(ctx context.Context, userID uuid.UUID) ([]ledger.Budget, error) {
	rows, err := s.q.ListLedgerBudgets(ctx, pgUUID(userID))
	if err != nil {
		return nil, err
	}
	budgets := make([]ledger.Budget, 0, len(rows))
	for _, row := range rows {
		budget, err := mapBudgetListRow(row)
		if err != nil {
			return nil, err
		}
		budgets = append(budgets, budget)
	}
	return budgets, nil
}

func (s *Store) GetBudget(ctx context.Context, userID, id uuid.UUID) (ledger.Budget, error) {
	row, err := s.q.GetLedgerBudget(ctx, ledgerdb.GetLedgerBudgetParams{
		ID: pgUUID(id), UserID: pgUUID(userID),
	})
	if err == pgx.ErrNoRows {
		return ledger.Budget{}, ledger.NotFoundError{Resource: "budget"}
	}
	if err != nil {
		return ledger.Budget{}, err
	}
	return mapBudgetRow(row)
}

func (s *Store) CreateBudget(ctx context.Context, userID uuid.UUID, input ledger.BudgetInput) (ledger.Budget, error) {
	var result ledger.Budget
	err := s.withTx(ctx, func(q *ledgerdb.Queries) error {
		if err := validateBudgetFilters(ctx, q, userID, input); err != nil {
			return err
		}
		amount, err := pgNumeric(input.AmountLimit)
		if err != nil {
			return err
		}
		start, err := pgDate(input.StartsOn)
		if err != nil {
			return err
		}
		end, err := pgDate(input.EndsOn)
		if err != nil {
			return err
		}
		now := time.Now().UTC()
		id := uuid.New()
		if err := q.InsertLedgerBudget(ctx, ledgerdb.InsertLedgerBudgetParams{
			ID: pgUUID(id), UserID: pgUUID(userID), Name: input.Name,
			AmountLimit: amount, StartsOn: start, EndsOn: end, Timezone: input.Timezone,
			AccountID: pgOptUUID(input.AccountID), CategoryID: pgOptUUID(input.CategoryID),
			CreatedAt: pgTimestamp(now), UpdatedAt: pgTimestamp(now),
		}); err != nil {
			return err
		}
		row, err := q.GetLedgerBudget(ctx, ledgerdb.GetLedgerBudgetParams{
			ID: pgUUID(id), UserID: pgUUID(userID),
		})
		if err != nil {
			return err
		}
		result, err = mapBudgetRow(row)
		return err
	})
	return result, err
}

func (s *Store) UpdateBudget(ctx context.Context, userID, id uuid.UUID, input ledger.BudgetInput) (ledger.Budget, error) {
	var result ledger.Budget
	err := s.withTx(ctx, func(q *ledgerdb.Queries) error {
		if err := validateBudgetFilters(ctx, q, userID, input); err != nil {
			return err
		}
		amount, err := pgNumeric(input.AmountLimit)
		if err != nil {
			return err
		}
		start, err := pgDate(input.StartsOn)
		if err != nil {
			return err
		}
		end, err := pgDate(input.EndsOn)
		if err != nil {
			return err
		}
		affected, err := q.UpdateLedgerBudget(ctx, ledgerdb.UpdateLedgerBudgetParams{
			Name: input.Name, AmountLimit: amount, StartsOn: start, EndsOn: end,
			Timezone: input.Timezone, AccountID: pgOptUUID(input.AccountID),
			CategoryID: pgOptUUID(input.CategoryID), UpdatedAt: pgTimestamp(time.Now().UTC()),
			ID: pgUUID(id), UserID: pgUUID(userID),
		})
		if err != nil {
			return err
		}
		if affected == 0 {
			return ledger.NotFoundError{Resource: "budget"}
		}
		row, err := q.GetLedgerBudget(ctx, ledgerdb.GetLedgerBudgetParams{
			ID: pgUUID(id), UserID: pgUUID(userID),
		})
		if err != nil {
			return err
		}
		result, err = mapBudgetRow(row)
		return err
	})
	return result, err
}

func (s *Store) DeleteBudget(ctx context.Context, userID, id uuid.UUID) error {
	now := time.Now().UTC()
	affected, err := s.q.SoftDeleteLedgerBudget(ctx, ledgerdb.SoftDeleteLedgerBudgetParams{
		DeletedAt: pgTimestamp(now), UpdatedAt: pgTimestamp(now),
		ID: pgUUID(id), UserID: pgUUID(userID),
	})
	if err != nil {
		return err
	}
	if affected == 0 {
		return ledger.NotFoundError{Resource: "budget"}
	}
	return nil
}

func validateBudgetFilters(ctx context.Context, q *ledgerdb.Queries, userID uuid.UUID, input ledger.BudgetInput) error {
	if input.AccountID != nil {
		account, err := q.GetLedgerAccount(ctx, ledgerdb.GetLedgerAccountParams{
			ID: pgUUID(*input.AccountID), UserID: pgUUID(userID),
		})
		if err == pgx.ErrNoRows || (err == nil && account.IsHidden) {
			return ledger.FieldError{Field: "account_id", Message: "account not found"}
		}
		if err != nil {
			return err
		}
	}
	if input.CategoryID != nil {
		_, err := q.GetUserCategoryForLedger(ctx, ledgerdb.GetUserCategoryForLedgerParams{
			UserID: pgUUID(userID), CategoryID: pgUUID(*input.CategoryID),
		})
		if err == pgx.ErrNoRows {
			return ledger.FieldError{Field: "category_id", Message: "category not found"}
		}
		if err != nil {
			return err
		}
	}
	return nil
}
