package v1

import (
	"net/http"
	"time"

	"github.com/zchelalo/expense-control-back/internal/middleware"
	"github.com/zchelalo/expense-control-back/internal/modules/ledger"
	"github.com/zchelalo/expense-control-back/pkg/response"
)

type createMovementRequest struct {
	Amount      float64    `json:"amount"`
	Type        string     `json:"type"`
	AccountID   *string    `json:"account_id"`
	CategoryID  *string    `json:"category_id"`
	Description string     `json:"description"`
	OccurredAt  *time.Time `json:"occurred_at"`
}

type patchMovementRequest struct {
	Amount      *float64   `json:"amount"`
	AccountID   *string    `json:"account_id"`
	CategoryID  *string    `json:"category_id"`
	Description *string    `json:"description"`
	OccurredAt  *time.Time `json:"occurred_at"`
}

func (h *Handler) ListMovements(w http.ResponseWriter, r *http.Request) {
	userID, ok := userIDFrom(w, r)
	if !ok {
		return
	}
	query := r.URL.Query()
	accountID, err := optionalUUID(ptrIfSet(query.Get("account_id")))
	if err != nil {
		writeError(w, r, err)
		return
	}
	categoryID, err := optionalUUID(ptrIfSet(query.Get("category_id")))
	if err != nil {
		writeError(w, r, err)
		return
	}
	dateFrom, err := parseQueryTime(query.Get("from"), false)
	if err != nil {
		writeError(w, r, err)
		return
	}
	dateTo, err := parseQueryTime(query.Get("to"), true)
	if err != nil {
		writeError(w, r, err)
		return
	}
	if dateFrom != nil && dateTo != nil && dateFrom.After(*dateTo) {
		writeError(w, r, ledger.FieldError{Field: "date_range", Message: "from must be before to"})
		return
	}
	movements, err := h.service.ListMovements(r.Context(), userID, ledger.MovementFilter{
		AccountID: accountID, CategoryID: categoryID, DateFrom: dateFrom, DateTo: dateTo,
		Limit: parseLimit(query.Get("limit")),
	})
	if err != nil {
		writeError(w, r, err)
		return
	}
	response.WriteJSON(w, http.StatusOK, map[string]any{"movements": movements}, nil, middleware.RequestIDFrom(r.Context()))
}

func (h *Handler) CreateMovement(w http.ResponseWriter, r *http.Request) {
	userID, ok := userIDFrom(w, r)
	if !ok {
		return
	}
	var req createMovementRequest
	if !decodeJSON(w, r, &req) {
		return
	}
	accountID, err := optionalUUID(req.AccountID)
	if err != nil {
		writeError(w, r, err)
		return
	}
	categoryID, err := optionalUUID(req.CategoryID)
	if err != nil {
		writeError(w, r, err)
		return
	}
	movement, err := h.service.CreateMovement(r.Context(), userID, ledger.MovementInput{
		Amount: req.Amount, TypeKey: req.Type, AccountID: accountID, CategoryID: categoryID,
		Description: req.Description, OccurredAt: req.OccurredAt,
	})
	if err != nil {
		writeError(w, r, err)
		return
	}
	response.WriteJSON(w, http.StatusCreated, movement, nil, middleware.RequestIDFrom(r.Context()))
}

func (h *Handler) GetMovement(w http.ResponseWriter, r *http.Request) {
	userID, ok := userIDFrom(w, r)
	if !ok {
		return
	}
	id, ok := parseUUIDParam(w, r, "id")
	if !ok {
		return
	}
	movement, err := h.service.GetMovement(r.Context(), userID, id)
	if err != nil {
		writeError(w, r, err)
		return
	}
	response.WriteJSON(w, http.StatusOK, movement, nil, middleware.RequestIDFrom(r.Context()))
}

func (h *Handler) UpdateMovement(w http.ResponseWriter, r *http.Request) {
	userID, ok := userIDFrom(w, r)
	if !ok {
		return
	}
	id, ok := parseUUIDParam(w, r, "id")
	if !ok {
		return
	}
	var req patchMovementRequest
	if !decodeJSON(w, r, &req) {
		return
	}
	movement, err := h.service.UpdateMovement(r.Context(), userID, id, ledger.MovementPatch{
		Amount: req.Amount, AccountID: req.AccountID, CategoryID: req.CategoryID,
		Description: req.Description, OccurredAt: req.OccurredAt,
	})
	if err != nil {
		writeError(w, r, err)
		return
	}
	response.WriteJSON(w, http.StatusOK, movement, nil, middleware.RequestIDFrom(r.Context()))
}

func (h *Handler) DeleteMovement(w http.ResponseWriter, r *http.Request) {
	userID, ok := userIDFrom(w, r)
	if !ok {
		return
	}
	id, ok := parseUUIDParam(w, r, "id")
	if !ok {
		return
	}
	if err := h.service.DeleteMovement(r.Context(), userID, id); err != nil {
		writeError(w, r, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func ptrIfSet(value string) *string {
	if value == "" {
		return nil
	}
	return &value
}
