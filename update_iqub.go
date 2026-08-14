package main

import (
	"io/ioutil"
	"strings"
)

func main() {
	path := "/Users/binyamfeyissa/Documents/Mesob wallet/mesob-entire system/mesob/services/iqub/internal/transport/http/handler.go"
	content, _ := ioutil.ReadFile(path)
	s := string(content)
	
	s = strings.Replace(s, "leaderID := subFromBearer(r)", "leaderID, role := authFromBearer(r)", 1)
	s = strings.Replace(s, "userID := subFromBearer(r)", "userID, _ := authFromBearer(r)", -1)
	s = strings.Replace(s, "inviterID := subFromBearer(r)", "inviterID, _ := authFromBearer(r)", -1)
	s = strings.Replace(s, "inviteeID := subFromBearer(r)", "inviteeID, _ := authFromBearer(r)", -1)
	
	oldFunc := `func subFromBearer(r *http.Request) uuid.UUID {
	auth := r.Header.Get("Authorization")
	if !strings.HasPrefix(auth, "Bearer ") {
		return uuid.Nil
	}
	parts := strings.Split(strings.TrimPrefix(auth, "Bearer "), ".")
	if len(parts) != 3 {
		return uuid.Nil
	}
	payload, err := base64.RawURLEncoding.DecodeString(parts[1])
	if err != nil {
		return uuid.Nil
	}
	var claims map[string]any
	if err := json.Unmarshal(payload, &claims); err != nil {
		return uuid.Nil
	}
	sub, _ := claims["sub"].(string)
	id, _ := uuid.FromString(sub)
	return id
}`

	newFunc := `func authFromBearer(r *http.Request) (uuid.UUID, string) {
	auth := r.Header.Get("Authorization")
	if !strings.HasPrefix(auth, "Bearer ") {
		return uuid.Nil, ""
	}
	parts := strings.Split(strings.TrimPrefix(auth, "Bearer "), ".")
	if len(parts) != 3 {
		return uuid.Nil, ""
	}
	payload, err := base64.RawURLEncoding.DecodeString(parts[1])
	if err != nil {
		return uuid.Nil, ""
	}
	var claims map[string]any
	if err := json.Unmarshal(payload, &claims); err != nil {
		return uuid.Nil, ""
	}
	sub, _ := claims["sub"].(string)
	id, _ := uuid.FromString(sub)
	role, _ := claims["role"].(string)
	return id, role
}`
	s = strings.Replace(s, oldFunc, newFunc, 1)

	ioutil.WriteFile(path, []byte(s), 0644)
}
