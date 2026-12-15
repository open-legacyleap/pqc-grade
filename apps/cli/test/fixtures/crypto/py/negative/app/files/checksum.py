from hashlib import md5


def file_checksum(path):
    with open(path, 'rb') as fh:
        return md5(fh.read()).hexdigest()
