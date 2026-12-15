import hashlib
from cryptography.hazmat.primitives.asymmetric import rsa


def check_password(password, stored):
    return hashlib.sha1(password.encode()).hexdigest() == stored


def make_keys():
    return rsa.generate_private_key(public_exponent=65537, key_size=2048)