package app

import (
	"context"
	"testing"
	"errors"
	"github.com/mesob-wallet/notification/internal/domain"
)

func TestSend_SuccessSMS(t *testing.T) {
	uc := &SendUseCase{
		Templates: &mockTemplateRepo{
			templates: map[string]*domain.Template{
				"OTP_CODE" + string(domain.LangAmharic) + string(domain.ChannelSMS): {
					Key:     "OTP_CODE",
					Lang:    domain.LangAmharic,
					Channel: domain.ChannelSMS,
					Body:    "Your code is {{code}}",
				},
			},
		},
		Deliveries: &mockDeliveryRepo{},
		SMS:        &mockSMS{},
		Users: &mockUserResolver{
			msisdn: "+251911223344",
		},
	}

	in := SendInput{
		UserID:      "user-1",
		TemplateKey: "OTP_CODE",
		Params: map[string]string{
			"code": "123456",
		},
	}

	out, err := uc.Execute(context.Background(), in)
	if err != nil {
		t.Fatalf("expected no error, got %v", err)
	}
	if out.Status != domain.DeliveryStatusSent {
		t.Errorf("expected SENT, got %v", out.Status)
	}
}

func TestSend_SMSFail(t *testing.T) {
	uc := &SendUseCase{
		Templates: &mockTemplateRepo{
			templates: map[string]*domain.Template{
				"OTP_CODE" + string(domain.LangAmharic) + string(domain.ChannelSMS): {
					Key:     "OTP_CODE",
					Lang:    domain.LangAmharic,
					Channel: domain.ChannelSMS,
					Body:    "Your code is {{code}}",
				},
			},
		},
		Deliveries: &mockDeliveryRepo{},
		SMS: &mockSMS{
			err: errors.New("sms failed"),
		},
		Users: &mockUserResolver{
			msisdn: "+251911223344",
		},
	}

	in := SendInput{
		UserID:      "user-1",
		TemplateKey: "OTP_CODE",
	}

	out, err := uc.Execute(context.Background(), in)
	if err != nil {
		t.Fatalf("expected no error, got %v", err)
	}
	// Still returns nil err but status is FAILED
	if out.Status != domain.DeliveryStatusFailed {
		t.Errorf("expected FAILED, got %v", out.Status)
	}
}
