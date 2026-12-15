package auth

import (
	"crypto/ecdsa"
	"crypto/elliptic"
	"crypto/md5"
	"crypto/rand"
	"crypto/rsa"
)

func Keys() {
	rsa.GenerateKey(rand.Reader, 1024)
	ecdsa.GenerateKey(elliptic.P256(), rand.Reader)
}

func HashPassword(password string) [16]byte {
	return md5.Sum([]byte(password))
}
