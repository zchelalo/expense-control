package v1

import (
	"net/http"

	"github.com/zchelalo/expense-control-back/internal/middleware"
	"github.com/zchelalo/expense-control-back/internal/modules/ledger"
	"github.com/zchelalo/expense-control-back/pkg/response"
)

type budgetRequest struct {
	Name        string  `json:"name"`
	AmountLimit float64 `json:"amount_limit"`
	StartsOn    string  `json:"starts_on"`
	EndsOn      string  `json:"ends_on"`
	Timezone    string  `json:"timezone"`
	AccountID   *string `json:"account_id"`
	CategoryID  *string `json:"category_id"`
}

func (h *Handler) ListBudgets(w http.ResponseWriter, r *http.Request) {
	userID, ok := userIDFrom(w, r)
	if !ok {
		return
	}
	budgets, err := h.service.ListBudgets(r.Context(), userID)
	if err != nil {
		writeError(w, r, err)
		return
	}
	response.WriteJSON(w, http.StatusOK, map[string]any{"budgets": budgets}, nil, middleware.RequestIDFrom(r.Context()))
}

func (h *Handler) GetBudget(w http.ResponseWriter, r *http.Request) {
	userID, ok := userIDFrom(w, r)
	if !ok {
		return
	}
	id, ok := parseUUIDParam(w, r, "id")
	if !ok {
		return
	}
	budget, err := h.service.GetBudget(r.Context(), userID, id)
	if err != nil {
		writeError(w, r, err)
		return
	}
	response.WriteJSON(w, http.StatusOK, budget, nil, middleware.RequestIDFrom(r.Context()))
}

func (h *Handler) CreateBudget(w http.ResponseWriter, r *http.Request) {
	userID, ok := userIDFrom(w, r)
	if !ok {
		return
	}
	input, ok := decodeBudget(w, r)
	if !ok {
		return
	}
	budget, err := h.service.CreateBudget(r.Context(), userID, input)
	if err != nil {
		writeError(w, r, err)
		return
	}
	response.WriteJSON(w, http.StatusCreated, budget, nil, middleware.RequestIDFrom(r.Context()))
}

func (h *Handler) UpdateBudget(w http.ResponseWriter, r *http.Request) {
	userID, ok := userIDFrom(w, r)
	if !ok {
		return
	}
	id, ok := parseUUIDParam(w, r, "id")
	if !ok {
		return
	}
	input, ok := decodeBudget(w, r)
	if !ok {
		return
	}
	budget, err := h.service.UpdateBudget(r.Context(), userID, id, input)
	if err != nil {
		writeError(w, r, err)
		return
	}
	response.WriteJSON(w, http.StatusOK, budget, nil, middleware.RequestIDFrom(r.Context()))
}

func (h *Handler) DeleteBudget(w http.ResponseWriter, r *http.Request) {
	userID, ok := userIDFrom(w, r)
	if !ok {
		return
	}
	id, ok := parseUUIDParam(w, r, "id")
	if !ok {
		return
	}
	if err := h.service.DeleteBudget(r.Context(), userID, id); err != nil {
		writeError(w, r, err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

func decodeBudget(w http.ResponseWriter, r *http.Request) (ledger.BudgetInput, bool) {
	var req budgetRequest
	if !decodeJSON(w, r, &req) {
		return ledger.BudgetInput{}, false
	}
	accountID, err := optionalUUID(req.AccountID)
	if err != nil {
		writeError(w, r, err)
		return ledger.BudgetInput{}, false
	}
	categoryID, err := optionalUUID(req.CategoryID)
	if err != nil {
		writeError(w, r, err)
		return ledger.BudgetInput{}, false
	}
	return ledger.BudgetInput{
		Name: req.Name, AmountLimit: req.AmountLimit, StartsOn: req.StartsOn,
		EndsOn: req.EndsOn, Timezone: req.Timezone, AccountID: accountID, CategoryID: categoryID,
	}, true
}
