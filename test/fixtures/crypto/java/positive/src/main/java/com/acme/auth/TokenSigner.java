package com.acme.auth;
import java.security.*;
import javax.crypto.*;
import javax.crypto.spec.IvParameterSpec;
public class TokenSigner {
  KeyPair rsa() throws Exception {
    KeyPairGenerator kpg = KeyPairGenerator.getInstance("RSA");
    kpg.initialize(1024);
    return kpg.generateKeyPair();
  }
  byte[] sign(byte[] data, PrivateKey k) throws Exception {
    Signature s = Signature.getInstance("SHA256withECDSA");
    s.initSign(k);
    return s.sign();
  }
  byte[] agree() throws Exception { return KeyAgreement.getInstance("ECDH").generateSecret(); }
  String passwordHash(String password) throws Exception {
    MessageDigest md = MessageDigest.getInstance("MD5");
    return new String(md.digest(password.getBytes()));
  }
  Cipher legacy() throws Exception { return Cipher.getInstance("DES/ECB/PKCS5Padding"); }
  Cipher aesDefault() throws Exception { return Cipher.getInstance("AES"); }
  IvParameterSpec iv() { return new IvParameterSpec(new byte[] {0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0}); }
}
