package com.acme;
import java.security.*;
import javax.crypto.*;
public class TokenSigner {
  KeyPair rsa() throws Exception {
    KeyPairGenerator kpg = KeyPairGenerator.getInstance("RSA");
    kpg.initialize(2048);
    return kpg.generateKeyPair();
  }
  byte[] sign(byte[] data, PrivateKey k) throws Exception {
    Signature s = Signature.getInstance("SHA256withRSA");
    s.initSign(k);
    return s.sign();
  }
  String passwordHash(String password) throws Exception {
    MessageDigest md = MessageDigest.getInstance("SHA-1");
    return new String(md.digest(password.getBytes()));
  }
  Cipher aes() throws Exception { return Cipher.getInstance("AES/GCM/NoPadding"); }
}