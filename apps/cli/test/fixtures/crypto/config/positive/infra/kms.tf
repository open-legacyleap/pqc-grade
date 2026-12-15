resource "aws_kms_key" "signing" {
  customer_master_key_spec = "RSA_2048"
  key_usage                = "SIGN_VERIFY"
}
resource "tls_private_key" "legacy" {
  algorithm = "RSA"
  rsa_bits  = 1024
}
