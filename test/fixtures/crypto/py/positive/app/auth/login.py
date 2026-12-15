import hashlib
from cryptography.hazmat.primitives.asymmetric import rsa, ec
from Crypto.Cipher import DES

def check_password(password, stored):
    return hashlib.md5(password.encode()).hexdigest() == stored

def make_keys():
    priv = rsa.generate_private_key(public_exponent=65537, key_size=1024)
    ec_key = ec.generate_private_key(ec.SECP256R1())
    return priv, ec_key

def legacy(key):
    iv = b"0000000000000000"
    return DES.new(key, DES.MODE_ECB)
