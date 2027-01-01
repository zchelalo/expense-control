package v1

import (
	"net/http"
	"time"

	"github.com/google/uuid"
	"github.com/zchelalo/expense-control-back/internal/middleware"
	"github.com/zchelalo/expense-control-back/internal/modules/ledger"
	"github.com/zchelalo/expense-control-back/pkg/response"
)

type draftRequest struct {
	ClientDraftID       string     `json:"client_draft_id"`
	DedupeKey           string     `json:"dedupe_key"`
	SourceChannel       string     `json:"source_channel"`
	BankKey             *string    `json:"bank_key"`
	Amount              *float64   `json:"amount"`
	Currency            *string    `json:"currency"`
	MerchantName        *string    `json:"merchant_name"`
	OccurredAt          *time.Time `json:"occurred_at"`
	SuggestedAccountID  *string    `json:"suggested_account_id"`
	SuggestedCategoryID *string    `json:"suggested_category_id"`
	ParseConfidence     string     `json:"parse_confidence"`
}

type draftBatchRequest struct {
	Drafts []draftRequest `json:"drafts"`
}

type draftPatchRequest struct {
	Amount              *float64   `json:"amount"`
	MerchantName        *string    `json:"merchant_name"`
	OccurredAt          *time.Time `json:"occurred_at"`
	SuggestedAccountID  *string    `json:"suggested_account_id"`
	SuggestedCategoryID *string    `json:"suggested_category_id"`
	ParseConfidence     *string    `json:"parse_confidence"`
}

func (h *Handler) ListDrafts(w http.ResponseWriter, r *http.Request) {
	userID, ok := userIDFrom(w, r)
	if !ok {
		return
	}
	status := r.URL.Query().Get("status")
	if status == "" {
		status = "pending"
	}
	drafts, err := h.service.ListDrafts(r.Context(), userID, status, parseLimit(r.URL.Query().Get("limit")))
	if err != nil {
		writeError(w, r, err)
		return
	}
	response.WriteJSON(w, http.StatusOK, map[string]any{"drafts": drafts}, nil, middleware.RequestIDFrom(r.Context()))
}

func (h *Handler) CreateDraft(w http.ResponseWriter, r *http.Request) {
	userID, ok := userIDFrom(w, r)
	if !ok {
		return
	}
	var req draftRequest
	if !decodeJSON(w, r, &req) {
		return
	}
	h.upsertDraft(w, r, userID, req, http.StatusCreated)
}

func (h *Handler) BatchDrafts(w http.ResponseWriter, r *http.Request) {
	userID, ok := userIDFrom(w, r)
	if !ok {
		return
	}
	var req draftBatchRequest
	if !decodeJSON(w, r, &req) {
		return
	}
	results := make([]ledger.Draft, 0, len(req.Drafts))
	for _, item := range req.Drafts {
		input, err := draftInput(item)
		if err != nil {
			writeError(w, r, err)
			return
		}
		draft, err := h.service.UpsertDraft(r.Context(), userID, input)
		if err != nil {
			writeError(w, r, err)
			return
		}
		results = append(results, draft)
	}
	response.WriteJSON(w, http.StatusOK, map[string]any{"drafts": results}, nil, middleware.RequestIDFrom(r.Context()))
}

func (h *Handler) UpdateDraft(w http.ResponseWriter, r *http.Request) {
	userID, ok := userIDFrom(w, r)
	if !ok {
		return
	}
	id, ok := parseUUIDParam(w, r, "id")
	if !ok {
		return
	}
	var req draftPatchRequest
	if !decodeJSON(w, r, &req) {
		return
	}
	draft, err := h.service.UpdateDraft(r.Context(), userID, id, ledger.DraftPatch{
		Amount: req.Amount, MerchantName: req.MerchantName, OccurredAt: req.OccurredAt,
		SuggestedAccountID: req.SuggestedAccountID, SuggestedCategoryID: req.SuggestedCategoryID,
		ParseConfidence: req.ParseConfidence,
	})
	if err != nil {
		writeError(w, r, err)
		return
	}
	response.WriteJSON(w, http.StatusOK, draft, nil, middleware.RequestIDFrom(r.Context()))
}

func (h *Handler) ConfirmDraft(w http.ResponseWriter, r *http.Request) {
	userID, ok := userIDFrom(w, r)
	if !ok {
		return
	}
	id, ok := parseUUIDParam(w, r, "id")
	if !ok {
		return
	}
	movement, err := h.service.ConfirmDraft(r.Context(), userID, id)
	if err != nil {
		writeError(w, r, err)
		return
	}
	response.WriteJSON(w, http.StatusOK, movement, nil, middleware.RequestIDFrom(r.Context()))
}

func (h *Handler) DismissDraft(w http.ResponseWriter, r *http.Request) {
	userID, ok := userIDFrom(w, r)
	if !ok {
		return
	}
	id, ok := parseUUIDParam(w, r, "id")
	if !ok {
		return
	}
	if err := h.service.DismissDraft(r.Context(), userID, id); err != nil {
		writeError(w, r, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func (h *Handler) upsertDraft(w http.ResponseWriter, r *http.Request, userID uuid.UUID, req draftRequest, status int) {
	input, err := draftInput(req)
	if err != nil {
		writeError(w, r, err)
		return
	}
	draft, err := h.service.UpsertDraft(r.Context(), userID, input)
	if err != nil {
		writeError(w, r, err)
		return
	}
	response.WriteJSON(w, status, draft, nil, middleware.RequestIDFrom(r.Context()))
}

func draftInput(req draftRequest) (ledger.DraftInput, error) {
	clientID, err := uuid.Parse(req.ClientDraftID)
	if err != nil {
		return ledger.DraftInput{}, ledger.FieldError{Field: "client_draft_id", Message: "invalid UUID"}
	}
	accountID, err := optionalUUID(req.SuggestedAccountID)
	if err != nil {
		return ledger.DraftInput{}, err
	}
	categoryID, err := optionalUUID(req.SuggestedCategoryID)
	if err != nil {
		return ledger.DraftInput{}, err
	}
	occurredAt := time.Now().UTC()
	if req.OccurredAt != nil {
		occurredAt = *req.OccurredAt
	}
	return ledger.DraftInput{
		ClientDraftID: clientID, DedupeKey: req.DedupeKey, SourceChannel: req.SourceChannel,
		BankKey: req.BankKey, Amount: req.Amount, Currency: req.Currency,
		MerchantName: req.MerchantName, OccurredAt: occurredAt,
		SuggestedAccountID: accountID, SuggestedCategoryID: categoryID,
		ParseConfidence: req.ParseConfidence,
	}, nil
}
