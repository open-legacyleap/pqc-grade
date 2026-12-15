package kem

import "crypto/mlkem"

func New() { mlkem.GenerateKey768() }
