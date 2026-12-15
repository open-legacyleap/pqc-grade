package sign

import (
	"crypto/mldsa"
	"crypto/rand"
)

// ML-DSA signing methods (FIPS 204), registered under their parameter-set
// names. Go 1.27 added crypto/mldsa to the standard library.
var (
	MethodMLDSA44 = "ML-DSA-44"
	MethodMLDSA65 = "ML-DSA-65"
	MethodMLDSA87 = "ML-DSA-87"
)

func Keys() {
	priv, err := mldsa.GenerateKey(mldsa.MLDSA44(), rand.Reader)
	if err != nil {
		return
	}
	_ = priv.PublicKey
}