package v1

import (
	"net/http"

	"github.com/zchelalo/expense-control-back/internal/middleware"
	"github.com/zchelalo/expense-control-back/internal/modules/ledger"
	"github.com/zchelalo/expense-control-back/pkg/response"
)

type createAccountRequest struct {
	Name           string   `json:"name"`
	Kind           string   `json:"kind"`
	Balance        float64  `json:"balance"`
	CreditLimit    *float64 `json:"credit_limit"`
	InstitutionKey *string  `json:"institution_key"`
	LastFour       *string  `json:"last_four"`
}

func (h *Handler) ListAccounts(w http.ResponseWriter, r *http.Request) {
	userID, ok := userIDFrom(w, r)
	if !ok {
		return
	}
	accounts, err := h.service.ListAccounts(r.Context(), userID)
	if err != nil {
		writeError(w, r, err)
		return
	}
	response.WriteJSON(w, http.StatusOK, map[string]any{"accounts": accounts}, nil, middleware.RequestIDFrom(r.Context()))
}

func (h *Handler) CreateAccount(w http.ResponseWriter, r *http.Request) {
	userID, ok := userIDFrom(w, r)
	if !ok {
		return
	}
	var req createAccountRequest
	if !decodeJSON(w, r, &req) {
		return
	}
	account, err := h.service.CreateAccount(r.Context(), userID, ledger.CreateAccountInput{
		Name: req.Name, Kind: req.Kind, Balance: req.Balance,
		CreditLimit: req.CreditLimit, InstitutionKey: req.InstitutionKey, LastFour: req.LastFour,
	})
	if err != nil {
		writeError(w, r, err)
		return
	}
	response.WriteJSON(w, http.StatusCreated, account, nil, middleware.RequestIDFrom(r.Context()))
}
