package main

import (
	"encoding/hex"
	"fmt"
	"crypto/rand"
	"golang.org/x/crypto/argon2"
)

const (
	saltLen      = 16
	argonTime    = 3
	argonMemory  = 64 * 1024
	argonThreads = 4
	argonKeyLen  = 32
)

func HashPIN(pin string) string {
	salt := make([]byte, saltLen)
	rand.Read(salt)
	hash := argon2.IDKey([]byte(pin), salt, argonTime, argonMemory, argonThreads, argonKeyLen)
	encoded := fmt.Sprintf("%s:%s", hex.EncodeToString(salt), hex.EncodeToString(hash))
	return encoded
}

func main() {
	fmt.Println(HashPIN("111111"))
}
