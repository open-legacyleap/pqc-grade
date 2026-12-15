// Legacy module kept for compatibility; uses weak primitives.
const CryptoJS = require('crypto-js');

function legacyDigest(input) {
  return CryptoJS.MD5(input).toString();
}

function legacyEncrypt(key, data) {
  return CryptoJS.AES.encrypt(data, key).toString();
}

module.exports = { legacyDigest, legacyEncrypt };