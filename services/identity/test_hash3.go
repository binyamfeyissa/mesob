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
	pinHash := "7ffa157cd687ce9abc4e104e7302fae2:f689de17c6e800454f4b07f1c9cab64eaaa45553db72fc9a91f7d3630bfc0257"
	pin := "111111"

	parts := strings.SplitN(string(pinHash), ":", 2)
	salt, _ := hex.DecodeString(parts[0])
	storedHash, _ := hex.DecodeString(parts[1])

	computed := argon2.IDKey([]byte(pin), salt, argonTime, argonMemory, argonThreads, argonKeyLen)
	
	fmt.Printf("Match: %v\n", subtle.ConstantTimeCompare(computed, storedHash) == 1)
}
