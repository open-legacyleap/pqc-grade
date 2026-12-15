use aes_gcm::{Aes256Gcm, KeyInit};
// RsaPrivateKey::new(rng, 1024) is only mentioned in a comment
pub fn seal(key: &[u8]) -> Aes256Gcm { Aes256Gcm::new_from_slice(key).unwrap() }
