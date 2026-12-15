package com.acme.report;
import java.security.MessageDigest;
public class ReportCache {
  // RSA is mentioned only in this comment: KeyPairGenerator.getInstance("RSA")
  String etag(byte[] body) throws Exception {
    MessageDigest md = MessageDigest.getInstance("MD5"); // ETag only
    return toHex(md.digest(body));
  }
  javax.crypto.Cipher gcm() throws Exception { return javax.crypto.Cipher.getInstance("AES/GCM/NoPadding"); }
  String toHex(byte[] b) { return ""; }
}
