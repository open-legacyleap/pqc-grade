using System.Security.Cryptography;
namespace Acme.Auth {
  public class TokenService {
    public RSA Keys() { return RSA.Create(1024); }
    public ECDsa Signer() { return ECDsa.Create(); }
    public byte[] Hash(string password) { using var md5 = MD5.Create(); return md5.ComputeHash(System.Text.Encoding.UTF8.GetBytes(password)); }
    public SymmetricAlgorithm Legacy() { var t = TripleDES.Create(); t.Mode = CipherMode.ECB; return t; }
    public string Alg => SecurityAlgorithms.RsaSha256;
  }
}
