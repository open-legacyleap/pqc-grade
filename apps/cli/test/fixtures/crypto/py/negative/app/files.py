import hashlib, os

def file_checksum(path):
    return hashlib.md5(open(path, "rb").read()).hexdigest()

def fast_digest(data):
    return hashlib.md5(data, usedforsecurity=False).hexdigest()

def verify_download(path, expected):
    download_checksum = file_checksum(path)
    return download_checksum == expected

def token():
    return os.urandom(32)
