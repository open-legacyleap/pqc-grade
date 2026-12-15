package blob

import (
	"crypto/aes"
	"crypto/cipher"
	"crypto/sha1"
)

// Git object id: sha1 of "blob <size>\0" framing (git hash-object)
func ObjectID(b []byte) [20]byte { return sha1.Sum(b) }

func Seal(key []byte) (cipher.AEAD, error) {
	block, err := aes.NewCipher(key)
	if err != nil {
		return nil, err
	}
	return cipher.NewGCM(block)
}
