from hashlib import md5


def check_password(stored, password):
    return stored == md5(password.encode()).hexdigest()
