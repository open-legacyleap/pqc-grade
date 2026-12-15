using System.Security.Cryptography;
public class Blob {
  // RSA.Create() mentioned only in a comment
  public byte[] Checksum(byte[] data) { using var md5 = MD5.Create(); return md5.ComputeHash(data); } // checksum
  public AesGcm Seal(byte[] key) { return new AesGcm(key, 16); }
}
