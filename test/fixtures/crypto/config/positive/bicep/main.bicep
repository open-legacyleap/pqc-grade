// Azure Key Vault key fixture (PQC Grade scanner test data)
// Exercises the IaC key-spec rules at regex level (proposal: v1 surfaces).
resource signingKey 'Microsoft.KeyVault/vaults/keys@2023-02-01' = {
  name: 'signing-key'
  properties: {
    kty: 'RSA-HSM'
  }
}

resource curveKey 'Microsoft.KeyVault/vaults/keys@2023-02-01' = {
  name: 'curve-key'
  properties: {
    kty: 'EC-HSM'
  }
}