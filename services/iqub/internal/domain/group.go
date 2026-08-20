package domain

import (
	"time"
	"github.com/gofrs/uuid"
	kiterr "github.com/mesob-wallet/go-kit/errors"
)

type GroupStatus string
const (
	GroupForming  GroupStatus = "FORMING"
	GroupActive   GroupStatus = "ACTIVE"
	GroupComplete GroupStatus = "COMPLETE"
	GroupDisbanded GroupStatus = "DISBANDED"
)

type Group struct {
	ID             uuid.UUID
	Name           string
	CycleMinor     int64
	Frequency      string
	MemberLimit    int
	PayoutOrder    string
	Status         GroupStatus
	LeaderID       uuid.UUID
	AgentID        *uuid.UUID
	PoolAccountID  *uuid.UUID
	JoinCode       string
	RotationNumber int
	CreatedAt      time.Time
	DeletedAt      *time.Time
}

func NewGroup(name string, cycleMinor int64, frequency string, memberLimit int, payoutOrder string, leaderID uuid.UUID) (*Group, error) {
	if cycleMinor <= 0 {
		return nil, &kiterr.DomainError{Code: "INVALID_REQUEST", Message: "Cycle amount must be greater than zero"}
	}
	if memberLimit < 2 {
		return nil, &kiterr.DomainError{Code: "INVALID_REQUEST", Message: "Member limit must be at least 2"}
	}
	if payoutOrder != "FIXED" && payoutOrder != "RANDOM" {
		return nil, &kiterr.DomainError{Code: "INVALID_REQUEST", Message: "Payout order must be FIXED or RANDOM"}
	}

	id, _ := uuid.NewV7()
	code, _ := uuid.NewV4()
	return &Group{
		ID: id, Name: name, CycleMinor: cycleMinor,
		Frequency: frequency, MemberLimit: memberLimit,
		PayoutOrder: payoutOrder, Status: GroupForming,
		LeaderID: leaderID, JoinCode: code.String()[:8],
		RotationNumber: 1,
		CreatedAt: time.Now().UTC(),
	}, nil
}
