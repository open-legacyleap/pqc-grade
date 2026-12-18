unit LicenseSigner;

interface

uses
  System.SysUtils, System.Hash, LbRSA, LbCipher, LbClass, DCPcrypt2, DCPdes, DCPrc4,
  IdSSLOpenSSLHeaders, Winapi.Windows;

type
  TLicenseSigner = class
  private
    FRsa: TLbRSASSA;
  public
    function SignLicense(const Payload: string): string;
    function HashPassword(const Password: string): string;
    function LegacyEncrypt(const Data: TBytes): TBytes;
  end;

implementation

const
  CALG_RSA_SIGN = $00002400;

function TLicenseSigner.SignLicense(const Payload: string): string;
begin
  FRsa := TLbRSASSA.Create(nil);
  FRsa.KeySize := aks1024;
  FRsa.GenerateKeyPair;
  Result := FRsa.SignString(Payload);
end;

function TLicenseSigner.HashPassword(const Password: string): string;
begin
  // password hashing with MD5 is a security use
  Result := THashMD5.GetHashString(Password);
end;

function TLicenseSigner.LegacyEncrypt(const Data: TBytes): TBytes;
var
  Cipher: TDCP_3des;
begin
  Cipher := TDCP_3des.Create(nil);
  Cipher.CipherMode := cmECB;
  Result := Data;
end;

procedure SessionKeyExchange;
var
  key: Pointer;
begin
  key := ECDH_compute_key(nil, 0, nil, nil, nil);
end;

end.
