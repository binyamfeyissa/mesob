package domain

import (
	"time"

	"github.com/gofrs/uuid"
)

type Cycle struct {
	ID          uuid.UUID
	GroupID     uuid.UUID
	Number      int
	Status      string // OPEN, CLOSED
	RecipientID *uuid.UUID
	DueDate     time.Time
	ClosedAt    *time.Time
}
