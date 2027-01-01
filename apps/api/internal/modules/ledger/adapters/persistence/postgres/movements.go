package postgres

import (
	"context"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	ledgerdb "github.com/zchelalo/expense-control-back/internal/db/sqlc/ledger"
	"github.com/zchelalo/expense-control-back/internal/modules/ledger"
)

func (s *Store) ListMovements(ctx context.Context, userID uuid.UUID, filter ledger.MovementFilter) ([]ledger.Movement, error) {
	rows, err := s.q.ListLedgerMovements(ctx, ledgerdb.ListLedgerMovementsParams{
		UserID:     pgUUID(userID),
		AccountID:  pgOptUUID(filter.AccountID),
		CategoryID: pgOptUUID(filter.CategoryID),
		DateFrom:   pgOptTimestamp(filter.DateFrom),
		DateTo:     pgOptTimestamp(filter.DateTo),
		LimitCount: int32(filter.Limit),
	})
	if err != nil {
		return nil, err
	}
	movements := make([]ledger.Movement, 0, len(rows))
	for _, row := range rows {
		movement, err := mapMovementListRow(row)
		if err != nil {
			return nil, err
		}
		movements = append(movements, movement)
	}
	return movements, nil
}

func (s *Store) GetMovement(ctx context.Context, userID, id uuid.UUID) (ledger.Movement, error) {
	row, err := s.q.GetLedgerMovement(ctx, ledgerdb.GetLedgerMovementParams{
		ID: pgUUID(id), UserID: pgUUID(userID),
	})
	if err == pgx.ErrNoRows {
		return ledger.Movement{}, ledger.NotFoundError{Resource: "movement"}
	}
	if err != nil {
		return ledger.Movement{}, err
	}
	return mapMovementRow(row)
}

func (s *Store) CreateMovement(ctx context.Context, userID uuid.UUID, input ledger.MovementInput) (ledger.Movement, error) {
	var result ledger.Movement
	err := s.withTx(ctx, func(q *ledgerdb.Queries) error {
		movement, err := createMovementTx(ctx, q, userID, input, time.Now().UTC())
		if err != nil {
			return err
		}
		result = movement
		return nil
	})
	return result, err
}

func createMovementTx(ctx context.Context, q *ledgerdb.Queries, userID uuid.UUID, input ledger.MovementInput, now time.Time) (ledger.Movement, error) {
	movementType, err := q.GetLedgerMovementTypeByKey(ctx, input.TypeKey)
	if err == pgx.ErrNoRows {
		return ledger.Movement{}, ledger.FieldError{Field: "type", Message: "movement type not found"}
	}
	if err != nil {
		return ledger.Movement{}, err
	}
	accountID, hidden, err := resolveMovementAccount(ctx, q, userID, input.AccountID)
	if err != nil {
		return ledger.Movement{}, err
	}
	categoryID, err := resolveMovementCategory(ctx, q, userID, input.CategoryID)
	if err != nil {
		return ledger.Movement{}, err
	}
	amount, err := pgNumeric(input.Amount)
	if err != nil {
		return ledger.Movement{}, err
	}
	id := uuid.New()
	occurredAt := now
	if input.OccurredAt != nil {
		occurredAt = *input.OccurredAt
	}
	if err := q.InsertLedgerMovement(ctx, ledgerdb.InsertLedgerMovementParams{
		ID: pgUUID(id), Amount: amount, Description: input.Description,
		MovementTypeID: movementType.ID, CategoryID: pgUUID(categoryID),
		AccountID: pgUUID(accountID), UserID: pgUUID(userID),
		OccurredAt: pgTimestamp(occurredAt), CreatedAt: pgTimestamp(now), UpdatedAt: pgTimestamp(now),
	}); err != nil {
		return ledger.Movement{}, err
	}
	if err := applyBalanceDelta(ctx, q, userID, accountID, signedAmount(input.TypeKey, input.Amount), hidden, now); err != nil {
		return ledger.Movement{}, err
	}
	row, err := q.GetLedgerMovement(ctx, ledgerdb.GetLedgerMovementParams{
		ID: pgUUID(id), UserID: pgUUID(userID),
	})
	if err != nil {
		return ledger.Movement{}, err
	}
	return mapMovementRow(row)
}

func (s *Store) UpdateMovement(ctx context.Context, userID, id uuid.UUID, patch ledger.MovementPatch) (ledger.Movement, error) {
	var result ledger.Movement
	err := s.withTx(ctx, func(q *ledgerdb.Queries) error {
		oldRow, err := q.GetLedgerMovement(ctx, ledgerdb.GetLedgerMovementParams{
			ID: pgUUID(id), UserID: pgUUID(userID),
		})
		if err == pgx.ErrNoRows {
			return ledger.NotFoundError{Resource: "movement"}
		}
		if err != nil {
			return err
		}
		now := time.Now().UTC()
		amount := oldRow.Amount
		description := oldRow.Description
		occurredAt := oldRow.OccurredAt.Time
		categoryID := uuidFromPG(oldRow.CategoryID)
		if patch.Amount != nil {
			amount, err = pgNumeric(*patch.Amount)
			if err != nil {
				return err
			}
		}
		if patch.Description != nil {
			description = *patch.Description
		}
		if patch.OccurredAt != nil {
			occurredAt = *patch.OccurredAt
		}
		if patch.CategoryID != nil {
			if *patch.CategoryID == "" {
				categoryID, err = ensureUncategorized(ctx, q, userID)
			} else {
				parsed, parseErr := uuid.Parse(*patch.CategoryID)
				if parseErr != nil {
					return ledger.FieldError{Field: "category_id", Message: "invalid UUID"}
				}
				categoryID, err = resolveMovementCategory(ctx, q, userID, &parsed)
			}
			if err != nil {
				return err
			}
		}

		oldAccountID := uuidFromPG(oldRow.AccountID)
		newAccountID := oldAccountID
		newHidden := oldRow.AccountIsHidden
		if patch.AccountID != nil {
			if *patch.AccountID == "" {
				newAccountID, newHidden, err = resolveMovementAccount(ctx, q, userID, nil)
			} else {
				parsed, parseErr := uuid.Parse(*patch.AccountID)
				if parseErr != nil {
					return ledger.FieldError{Field: "account_id", Message: "invalid UUID"}
				}
				newAccountID, newHidden, err = resolveMovementAccount(ctx, q, userID, &parsed)
			}
			if err != nil {
				return err
			}
		}

		oldAmount, err := numericToFloat(oldRow.Amount)
		if err != nil {
			return err
		}
		newAmount, err := numericToFloat(amount)
		if err != nil {
			return err
		}
		oldDelta := signedAmount(oldRow.MovementTypeKey, oldAmount)
		newDelta := signedAmount(oldRow.MovementTypeKey, newAmount)
		if !oldRow.AccountIsHidden && oldRow.AccountTrackBalance {
			if err := applyBalanceDelta(ctx, q, userID, oldAccountID, -oldDelta, false, now); err != nil {
				return err
			}
		}
		if !newHidden {
			if err := applyBalanceDelta(ctx, q, userID, newAccountID, newDelta, false, now); err != nil {
				return err
			}
		}
		affected, err := q.UpdateLedgerMovement(ctx, ledgerdb.UpdateLedgerMovementParams{
			Amount: amount, Description: description, CategoryID: pgUUID(categoryID),
			AccountID: pgUUID(newAccountID), OccurredAt: pgTimestamp(occurredAt),
			UpdatedAt: pgTimestamp(now), ID: pgUUID(id), UserID: pgUUID(userID),
		})
		if err != nil {
			return err
		}
		if affected == 0 {
			return ledger.NotFoundError{Resource: "movement"}
		}
		row, err := q.GetLedgerMovement(ctx, ledgerdb.GetLedgerMovementParams{
			ID: pgUUID(id), UserID: pgUUID(userID),
		})
		if err != nil {
			return err
		}
		result, err = mapMovementRow(row)
		return err
	})
	return result, err
}

func (s *Store) DeleteMovement(ctx context.Context, userID, id uuid.UUID) error {
	return s.withTx(ctx, func(q *ledgerdb.Queries) error {
		row, err := q.GetLedgerMovement(ctx, ledgerdb.GetLedgerMovementParams{
			ID: pgUUID(id), UserID: pgUUID(userID),
		})
		if err == pgx.ErrNoRows {
			return ledger.NotFoundError{Resource: "movement"}
		}
		if err != nil {
			return err
		}
		now := time.Now().UTC()
		if !row.AccountIsHidden && row.AccountTrackBalance {
			amount, err := numericToFloat(row.Amount)
			if err != nil {
				return err
			}
			delta := -signedAmount(row.MovementTypeKey, amount)
			if err := applyBalanceDelta(ctx, q, userID, uuidFromPG(row.AccountID), delta, false, now); err != nil {
				return err
			}
		}
		affected, err := q.SoftDeleteLedgerMovement(ctx, ledgerdb.SoftDeleteLedgerMovementParams{
			DeletedAt: pgTimestamp(now), UpdatedAt: pgTimestamp(now),
			ID: pgUUID(id), UserID: pgUUID(userID),
		})
		if err != nil {
			return err
		}
		if affected == 0 {
			return ledger.NotFoundError{Resource: "movement"}
		}
		return nil
	})
}
