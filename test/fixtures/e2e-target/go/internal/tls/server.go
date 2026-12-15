package tlsconf

import (
	"crypto/ecdsa"
	"crypto/elliptic"
	"crypto/rand"
	"crypto/rsa"
	"crypto/tls"
)

func Keys() {
	rsa.GenerateKey(rand.Reader, 2048)
	ecdsa.GenerateKey(elliptic.P256(), rand.Reader)
}

func ServerConfig(cert tls.Certificate) *tls.Config {
	return &tls.Config{
		Certificates: []tls.Certificate{cert},
		MinVersion:   tls.VersionTLS12,
		CurvePreferences: []elliptic.Curve{elliptic.P256()},
	}
}