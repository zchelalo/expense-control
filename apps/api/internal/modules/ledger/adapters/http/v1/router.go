package v1

import (
	"net/http"

	"github.com/zchelalo/expense-control-back/internal/middleware"
)

type Router struct {
	handler    *Handler
	middleware *middleware.Middleware
}

func NewRouter(handler *Handler, mdw *middleware.Middleware) *Router {
	return &Router{handler: handler, middleware: mdw}
}

func (r *Router) Register(mux *http.ServeMux) {
	auth := func(next http.HandlerFunc) http.Handler {
		return middleware.ApplyMiddlewares(next, r.middleware.Auth)
	}
	mux.Handle("GET /accounts", auth(r.handler.ListAccounts))
	mux.Handle("POST /accounts", auth(r.handler.CreateAccount))

	mux.Handle("GET /movements", auth(r.handler.ListMovements))
	mux.Handle("POST /movements", auth(r.handler.CreateMovement))
	mux.Handle("GET /movements/{id}", auth(r.handler.GetMovement))
	mux.Handle("PATCH /movements/{id}", auth(r.handler.UpdateMovement))
	mux.Handle("DELETE /movements/{id}", auth(r.handler.DeleteMovement))

	mux.Handle("GET /budgets", auth(r.handler.ListBudgets))
	mux.Handle("POST /budgets", auth(r.handler.CreateBudget))
	mux.Handle("GET /budgets/{id}", auth(r.handler.GetBudget))
	mux.Handle("PATCH /budgets/{id}", auth(r.handler.UpdateBudget))
	mux.Handle("PUT /budgets/{id}", auth(r.handler.UpdateBudget))
	mux.Handle("DELETE /budgets/{id}", auth(r.handler.DeleteBudget))

	mux.Handle("GET /drafts", auth(r.handler.ListDrafts))
	mux.Handle("POST /drafts", auth(r.handler.CreateDraft))
	mux.Handle("POST /drafts/batch", auth(r.handler.BatchDrafts))
	mux.Handle("PATCH /drafts/{id}", auth(r.handler.UpdateDraft))
	mux.Handle("POST /drafts/{id}/confirm", auth(r.handler.ConfirmDraft))
	mux.Handle("POST /drafts/{id}/dismiss", auth(r.handler.DismissDraft))
}
