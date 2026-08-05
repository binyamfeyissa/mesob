package domain

import (
	"testing"
)

func TestSession_Next(t *testing.T) {
	s := &Session{
		ID:     "s1",
		MSISDN: "+251911",
		State:  StateMain,
		Lang:   "en",
	}

	msg, cont := s.Next("1") // Send money
	if !cont {
		t.Error("expected continue")
	}
	if s.State != StateSendMoney {
		t.Errorf("expected SEND_MONEY, got %v", s.State)
	}

	msg, cont = s.Next("0911223344")
	if !cont {
		t.Error("expected continue")
	}
	if s.State != StateEnterAmount {
		t.Errorf("expected ENTER_AMOUNT, got %v", s.State)
	}

	msg, cont = s.Next("100")
	if !cont {
		t.Error("expected continue")
	}
	if s.State != StateEnterPIN {
		t.Errorf("expected ENTER_PIN, got %v", s.State)
	}

	msg, cont = s.Next("1234")
	if cont {
		t.Error("expected not continue")
	}
	if s.State != StateMain {
		t.Errorf("expected MAIN, got %v", s.State)
	}
	if msg == "" {
		t.Error("expected confirmation message")
	}
}
