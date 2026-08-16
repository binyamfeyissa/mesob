package main

import (
	"encoding/hex"
	"fmt"
	"strings"
	"crypto/subtle"
	"golang.org/x/crypto/argon2"
)

const (
	saltLen      = 16
	argonTime    = 1
	argonMemory  = 64 * 1024
	argonThreads = 4
	argonKeyLen  = 32
)

func main() {
	pinHash := "6131363630633830386638646132333036663532323737396333346536343534:9b47e2f5b66d480ee28f41ca9a5ffaa49ee2f3c7e3f8902506b3a0e10b1448b1"
	pin := "111111"

	parts := strings.SplitN(string(pinHash), ":", 2)
	fmt.Printf("Parts: %d\n", len(parts))
	salt, err := hex.DecodeString(parts[0])
	fmt.Printf("Salt len: %d, err: %v\n", len(salt), err)
	storedHash, err := hex.DecodeString(parts[1])
	fmt.Printf("StoredHash len: %d, err: %v\n", len(storedHash), err)

	computed := argon2.IDKey([]byte(pin), salt, argonTime, argonMemory, argonThreads, argonKeyLen)
	
	fmt.Printf("Computed: %x\n", computed)
	fmt.Printf("Match: %v\n", subtle.ConstantTimeCompare(computed, storedHash) == 1)
}
