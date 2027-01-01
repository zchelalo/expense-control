package postgres

import (
	"context"
	"errors"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgtype"
	ledgerdb "github.com/zchelalo/expense-control-back/internal/db/sqlc/ledger"
	"github.com/zchelalo/expense-control-back/internal/modules/ledger"
)

func (s *Store) ListDrafts(ctx context.Context, userID uuid.UUID, status string, limit int) ([]ledger.Draft, error) {
	statusParam := pgtype.Text{Valid: false}
	if status != "" {
		statusParam = pgtype.Text{String: status, Valid: true}
	}
	rows, err := s.q.ListLedgerDrafts(ctx, ledgerdb.ListLedgerDraftsParams{
		UserID: pgUUID(userID), Status: statusParam, LimitCount: int32(limit),
	})
	if err != nil {
		return nil, err
	}
	drafts := make([]ledger.Draft, 0, len(rows))
	for _, row := range rows {
		draft, err := mapListDraftRow(row)
		if err != nil {
			return nil, err
		}
		drafts = append(drafts, draft)
	}
	return drafts, nil
}

func (s *Store) UpsertDraft(ctx context.Context, userID uuid.UUID, input ledger.DraftInput) (ledger.Draft, error) {
	var result ledger.Draft
	err := s.withTx(ctx, func(q *ledgerdb.Queries) error {
		existing, err := q.GetLedgerDraftByClientOrDedupe(ctx, ledgerdb.GetLedgerDraftByClientOrDedupeParams{
			UserID: pgUUID(userID), ClientDraftID: pgUUID(input.ClientDraftID), DedupeKey: input.DedupeKey,
		})
		if err == nil {
			result, err = mapDraftRow(existing)
			return err
		}
		if err != pgx.ErrNoRows {
			return err
		}
		accountID := s.sanitizeAccountRef(ctx, q, userID, input.SuggestedAccountID)
		categoryID := s.sanitizeCategoryRef(ctx, q, userID, input.SuggestedCategoryID)
		amount, err := pgNumericPtr(input.Amount)
		if err != nil {
			return err
		}
		now := time.Now().UTC()
		row, err := q.InsertLedgerDraft(ctx, ledgerdb.InsertLedgerDraftParams{
			ID: pgUUID(uuid.New()), UserID: pgUUID(userID),
			ClientDraftID: pgUUID(input.ClientDraftID), DedupeKey: input.DedupeKey,
			SourceChannel: input.SourceChannel, BankKey: pgTextPtr(input.BankKey),
			Amount: amount, Currency: pgTextPtr(input.Currency), MerchantName: pgTextPtr(input.MerchantName),
			OccurredAt: pgTimestamp(input.OccurredAt), SuggestedAccountID: pgOptUUID(accountID),
			SuggestedCategoryID: pgOptUUID(categoryID), ParseConfidence: input.ParseConfidence,
			CreatedAt: pgTimestamp(now), UpdatedAt: pgTimestamp(now),
		})
		if err != nil {
			var pgErr *pgconn.PgError
			if errors.As(err, &pgErr) && pgErr.Code == "23505" {
				existing, findErr := q.GetLedgerDraftByClientOrDedupe(ctx, ledgerdb.GetLedgerDraftByClientOrDedupeParams{
					UserID: pgUUID(userID), ClientDraftID: pgUUID(input.ClientDraftID), DedupeKey: input.DedupeKey,
				})
				if findErr == nil {
					result, err = mapDraftRow(existing)
					return err
				}
			}
			return err
		}
		result, err = mapInsertDraftRow(row)
		return err
	})
	return result, err
}

func (s *Store) UpdateDraft(ctx context.Context, userID, id uuid.UUID, patch ledger.DraftPatch) (ledger.Draft, error) {
	var result ledger.Draft
	err := s.withTx(ctx, func(q *ledgerdb.Queries) error {
		current, err := q.GetLedgerDraftForUpdate(ctx, ledgerdb.GetLedgerDraftForUpdateParams{
			ID: pgUUID(id), UserID: pgUUID(userID),
		})
		if err == pgx.ErrNoRows {
			return ledger.NotFoundError{Resource: "draft"}
		}
		if err != nil {
			return err
		}
		if current.Status != "pending" {
			return ledger.ErrConflict
		}
		amount := current.Amount
		if patch.Amount != nil {
			amount, err = pgNumericPtr(patch.Amount)
			if err != nil {
				return err
			}
		}
		merchant := current.MerchantName
		if patch.MerchantName != nil {
			merchant = pgTextPtr(patch.MerchantName)
		}
		occurredAt := current.OccurredAt
		if patch.OccurredAt != nil {
			occurredAt = pgTimestamp(*patch.OccurredAt)
		}
		accountID := current.SuggestedAccountID
		if patch.SuggestedAccountID != nil {
			accountID, err = s.resolveDraftAccountPatch(ctx, q, userID, *patch.SuggestedAccountID)
			if err != nil {
				return err
			}
		}
		categoryID := current.SuggestedCategoryID
		if patch.SuggestedCategoryID != nil {
			categoryID, err = s.resolveDraftCategoryPatch(ctx, q, userID, *patch.SuggestedCategoryID)
			if err != nil {
				return err
			}
		}
		confidence := current.ParseConfidence
		if patch.ParseConfidence != nil {
			confidence = *patch.ParseConfidence
		}
		row, err := q.UpdateLedgerDraft(ctx, ledgerdb.UpdateLedgerDraftParams{
			Amount: amount, MerchantName: merchant, OccurredAt: occurredAt,
			SuggestedAccountID: accountID, SuggestedCategoryID: categoryID,
			ParseConfidence: confidence, UpdatedAt: pgTimestamp(time.Now().UTC()),
			ID: pgUUID(id), UserID: pgUUID(userID),
		})
		if err != nil {
			return err
		}
		result, err = mapUpdateDraftRow(row)
		return err
	})
	return result, err
}

func (s *Store) ConfirmDraft(ctx context.Context, userID, id uuid.UUID) (ledger.Movement, error) {
	var result ledger.Movement
	err := s.withTx(ctx, func(q *ledgerdb.Queries) error {
		draft, err := q.GetLedgerDraftForUpdate(ctx, ledgerdb.GetLedgerDraftForUpdateParams{
			ID: pgUUID(id), UserID: pgUUID(userID),
		})
		if err == pgx.ErrNoRows {
			return ledger.NotFoundError{Resource: "draft"}
		}
		if err != nil {
			return err
		}
		if draft.Status == "confirmed" && draft.ConfirmedMovementID.Valid {
			row, err := q.GetLedgerMovement(ctx, ledgerdb.GetLedgerMovementParams{
				ID: draft.ConfirmedMovementID, UserID: pgUUID(userID),
			})
			if err != nil {
				return err
			}
			result, err = mapMovementRow(row)
			return err
		}
		if draft.Status != "pending" {
			return ledger.ErrConflict
		}
		if !draft.Amount.Valid {
			return ledger.FieldError{Field: "amount", Message: "amount is required before confirming"}
		}
		amount, err := numericToFloat(draft.Amount)
		if err != nil {
			return err
		}
		var accountID *uuid.UUID
		if draft.SuggestedAccountID.Valid {
			value := uuidFromPG(draft.SuggestedAccountID)
			accountID = &value
		}
		var categoryID *uuid.UUID
		if draft.SuggestedCategoryID.Valid {
			value := uuidFromPG(draft.SuggestedCategoryID)
			categoryID = &value
		}
		description := ""
		if draft.MerchantName.Valid {
			description = draft.MerchantName.String
		}
		occurredAt := draft.OccurredAt.Time.UTC()
		movement, err := createMovementTx(ctx, q, userID, ledger.MovementInput{
			Amount: amount, TypeKey: "expense", AccountID: accountID,
			CategoryID: categoryID, Description: description, OccurredAt: &occurredAt,
		}, time.Now().UTC())
		if err != nil {
			return err
		}
		affected, err := q.MarkLedgerDraftConfirmed(ctx, ledgerdb.MarkLedgerDraftConfirmedParams{
			ConfirmedMovementID: pgUUID(movement.ID), UpdatedAt: pgTimestamp(time.Now().UTC()),
			ID: pgUUID(id), UserID: pgUUID(userID),
		})
		if err != nil {
			return err
		}
		if affected == 0 {
			return ledger.ErrConflict
		}
		result = movement
		return nil
	})
	return result, err
}

func (s *Store) DismissDraft(ctx context.Context, userID, id uuid.UUID) error {
	affected, err := s.q.MarkLedgerDraftDismissed(ctx, ledgerdb.MarkLedgerDraftDismissedParams{
		UpdatedAt: pgTimestamp(time.Now().UTC()), ID: pgUUID(id), UserID: pgUUID(userID),
	})
	if err != nil {
		return err
	}
	if affected > 0 {
		return nil
	}
	_, err = s.q.GetLedgerDraftByID(ctx, ledgerdb.GetLedgerDraftByIDParams{
		ID: pgUUID(id), UserID: pgUUID(userID),
	})
	if err == pgx.ErrNoRows {
		return ledger.NotFoundError{Resource: "draft"}
	}
	return err
}

func (s *Store) sanitizeAccountRef(ctx context.Context, q *ledgerdb.Queries, userID uuid.UUID, id *uuid.UUID) *uuid.UUID {
	if id == nil {
		return nil
	}
	account, err := q.GetLedgerAccount(ctx, ledgerdb.GetLedgerAccountParams{
		ID: pgUUID(*id), UserID: pgUUID(userID),
	})
	if err != nil || account.IsHidden {
		return nil
	}
	return id
}

func (s *Store) sanitizeCategoryRef(ctx context.Context, q *ledgerdb.Queries, userID uuid.UUID, id *uuid.UUID) *uuid.UUID {
	if id == nil {
		return nil
	}
	_, err := q.GetUserCategoryForLedger(ctx, ledgerdb.GetUserCategoryForLedgerParams{
		UserID: pgUUID(userID), CategoryID: pgUUID(*id),
	})
	if err != nil {
		return nil
	}
	return id
}

func (s *Store) resolveDraftAccountPatch(ctx context.Context, q *ledgerdb.Queries, userID uuid.UUID, raw string) (pgtype.UUID, error) {
	if raw == "" {
		return pgtype.UUID{Valid: false}, nil
	}
	id, err := uuid.Parse(raw)
	if err != nil {
		return pgtype.UUID{}, ledger.FieldError{Field: "suggested_account_id", Message: "invalid UUID"}
	}
	account, err := q.GetLedgerAccount(ctx, ledgerdb.GetLedgerAccountParams{
		ID: pgUUID(id), UserID: pgUUID(userID),
	})
	if err == pgx.ErrNoRows || (err == nil && account.IsHidden) {
		return pgtype.UUID{}, ledger.FieldError{Field: "suggested_account_id", Message: "account not found"}
	}
	if err != nil {
		return pgtype.UUID{}, err
	}
	return pgUUID(id), nil
}

func (s *Store) resolveDraftCategoryPatch(ctx context.Context, q *ledgerdb.Queries, userID uuid.UUID, raw string) (pgtype.UUID, error) {
	if raw == "" {
		return pgtype.UUID{Valid: false}, nil
	}
	id, err := uuid.Parse(raw)
	if err != nil {
		return pgtype.UUID{}, ledger.FieldError{Field: "suggested_category_id", Message: "invalid UUID"}
	}
	_, err = q.GetUserCategoryForLedger(ctx, ledgerdb.GetUserCategoryForLedgerParams{
		UserID: pgUUID(userID), CategoryID: pgUUID(id),
	})
	if err == pgx.ErrNoRows {
		return pgtype.UUID{}, ledger.FieldError{Field: "suggested_category_id", Message: "category not found"}
	}
	if err != nil {
		return pgtype.UUID{}, err
	}
	return pgUUID(id), nil
}
