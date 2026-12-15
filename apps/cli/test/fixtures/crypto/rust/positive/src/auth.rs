use rsa::{RsaPrivateKey, Pkcs1v15Encrypt};
use md5;

pub fn keys(rng: &mut impl rand::RngCore) -> RsaPrivateKey {
    RsaPrivateKey::new(rng, 1024).unwrap()
}

pub fn password_digest(password: &str) -> md5::Digest {
    md5::compute(password.as_bytes())
}
