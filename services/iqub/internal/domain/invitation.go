package domain

import (
	"time"

	"github.com/gofrs/uuid"
)

type InvitationStatus string

const (
	InvitationStatusPending  InvitationStatus = "PENDING"
	InvitationStatusAccepted InvitationStatus = "ACCEPTED"
	InvitationStatusRejected InvitationStatus = "REJECTED"
)

type Invitation struct {
	ID        uuid.UUID
	GroupID   uuid.UUID
	InviterID uuid.UUID
	InviteeID uuid.UUID
	Status    InvitationStatus
	CreatedAt time.Time
}

func NewInvitation(groupID, inviterID, inviteeID uuid.UUID) (*Invitation, error) {
	id, err := uuid.NewV4()
	if err != nil {
		return nil, err
	}
	return &Invitation{
		ID:        id,
		GroupID:   groupID,
		InviterID: inviterID,
		InviteeID: inviteeID,
		Status:    InvitationStatusPending,
		CreatedAt: time.Now().UTC(),
	}, nil
}
