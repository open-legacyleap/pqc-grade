unit FileChecksum;

interface

uses
  System.SysUtils, System.Hash, System.Classes;

function FileContentHash(const FileName: string): string;
function CacheKey(const Name: string): string;

implementation

// content hash for change detection; SHA-256 is not a quantum-vulnerable primitive
function FileContentHash(const FileName: string): string;
begin
  Result := THashSHA2.GetHashStringFromFile(FileName);
end;

{ cache key only - not a security use }
function CacheKey(const Name: string): string;
begin
  Result := THashBobJenkins.GetHashString(Name);
end;

(* A comment that mentions TLbRSA and RSA_sign must not be a finding. *)
// TDCP_rc4 in a comment is not a finding either

end.
