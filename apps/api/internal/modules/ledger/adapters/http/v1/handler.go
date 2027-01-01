package v1

import (
	"encoding/json"
	"errors"
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/zchelalo/expense-control-back/internal/middleware"
	"github.com/zchelalo/expense-control-back/internal/modules/ledger"
	"github.com/zchelalo/expense-control-back/pkg/response"
)

type Handler struct {
	service *ledger.Service
}

func NewHandler(service *ledger.Service) *Handler {
	return &Handler{service: service}
}

func userIDFrom(w http.ResponseWriter, r *http.Request) (uuid.UUID, bool) {
	rid := middleware.RequestIDFrom(r.Context())
	id, ok := middleware.SubjectIDFrom(r.Context())
	if !ok {
		response.WriteError(w, http.StatusUnauthorized, response.APIError{
			Code: "unauthorized", Message: "subject id not found in context",
		}, rid)
		return uuid.Nil, false
	}
	return id, true
}

func decodeJSON(w http.ResponseWriter, r *http.Request, target any) bool {
	rid := middleware.RequestIDFrom(r.Context())
	if err := json.NewDecoder(r.Body).Decode(target); err != nil {
		response.WriteError(w, http.StatusBadRequest, response.APIError{
			Code: "invalid_json", Message: "invalid json body",
		}, rid)
		return false
	}
	return true
}

func writeError(w http.ResponseWriter, r *http.Request, err error) {
	rid := middleware.RequestIDFrom(r.Context())
	switch {
	case errors.As(err, &ledger.FieldError{}):
		var fieldErr ledger.FieldError
		errors.As(err, &fieldErr)
		response.WriteError(w, http.StatusBadRequest, response.APIError{
			Code: "invalid_" + fieldErr.Field, Message: fieldErr.Error(),
		}, rid)
	case errors.Is(err, ledger.ErrValidation):
		response.WriteError(w, http.StatusBadRequest, response.APIError{
			Code: "invalid_input", Message: err.Error(),
		}, rid)
	case errors.Is(err, ledger.ErrNotFound):
		response.WriteError(w, http.StatusNotFound, response.APIError{
			Code: "not_found", Message: err.Error(),
		}, rid)
	case errors.Is(err, ledger.ErrConflict):
		response.WriteError(w, http.StatusConflict, response.APIError{
			Code: "conflict", Message: "resource is no longer pending",
		}, rid)
	default:
		response.WriteError(w, http.StatusInternalServerError, response.APIError{
			Code: "internal_error", Message: "internal server error",
		}, rid)
	}
}

func parseUUIDParam(w http.ResponseWriter, r *http.Request, name string) (uuid.UUID, bool) {
	id, err := uuid.Parse(r.PathValue(name))
	if err != nil {
		rid := middleware.RequestIDFrom(r.Context())
		response.WriteError(w, http.StatusBadRequest, response.APIError{
			Code: "invalid_id", Message: "invalid UUID",
		}, rid)
		return uuid.Nil, false
	}
	return id, true
}

func optionalUUID(value *string) (*uuid.UUID, error) {
	if value == nil || strings.TrimSpace(*value) == "" {
		return nil, nil
	}
	id, err := uuid.Parse(strings.TrimSpace(*value))
	if err != nil {
		return nil, ledger.FieldError{Field: "id", Message: "invalid UUID"}
	}
	return &id, nil
}

func parseQueryTime(raw string, endOfDay bool) (*time.Time, error) {
	if raw == "" {
		return nil, nil
	}
	for _, layout := range []string{time.RFC3339Nano, time.RFC3339} {
		if parsed, err := time.Parse(layout, raw); err == nil {
			value := parsed.UTC()
			return &value, nil
		}
	}
	parsed, err := time.Parse("2006-01-02", raw)
	if err != nil {
		return nil, ledger.FieldError{Field: "date", Message: "must be RFC3339 or YYYY-MM-DD"}
	}
	if endOfDay {
		parsed = parsed.Add(24*time.Hour - time.Nanosecond)
	}
	value := parsed.UTC()
	return &value, nil
}

func parseLimit(raw string) int {
	if raw == "" {
		return 100
	}
	limit, err := strconv.Atoi(raw)
	if err != nil {
		return 100
	}
	return limit
}
