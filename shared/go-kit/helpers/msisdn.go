package helpers

import "strings"

// NormalizeMSISDN standardizes phone numbers by stripping formatting characters
// and prefixing. For example, "+251911..." becomes "251911...".
func NormalizeMSISDN(phone string) string {
	// Remove all whitespace
	phone = strings.ReplaceAll(phone, " ", "")
	phone = strings.ReplaceAll(phone, "-", "")
	
	// Strip "+" prefix if present
	if strings.HasPrefix(phone, "+") {
		phone = strings.TrimPrefix(phone, "+")
	}

	// In the future, we could also normalize local formatting (e.g. "0911" -> "251911")
	// For now, this just matches our current backend expectations.
	return phone
}
