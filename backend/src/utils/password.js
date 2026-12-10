const crypto = require('crypto');

const SCRYPT_KEYLEN = 64;

/**
 * Hashes a plaintext password using Node's built-in scrypt with a random 16-byte salt.
 */
function hashPassword(password) {
  return new Promise((resolve, reject) => {
    const salt = crypto.randomBytes(16).toString('hex');
    crypto.scrypt(password, salt, SCRYPT_KEYLEN, (err, derivedKey) => {
      if (err) {
        reject(err);
        return;
      }
      resolve(`${salt}:${derivedKey.toString('hex')}`);
    });
  });
}

/**
 * Verifies a plaintext password against a stored "salt:hash" string in constant time.
 */
function verifyPassword(password, storedHash) {
  return new Promise((resolve, reject) => {
    const [salt, keyHex] = String(storedHash).split(':');
    if (!salt || !keyHex) {
      resolve(false);
      return;
    }

    const expectedBuf = Buffer.from(keyHex, 'hex');
    crypto.scrypt(password, salt, SCRYPT_KEYLEN, (err, derivedKey) => {
      if (err) {
        reject(err);
        return;
      }
      if (derivedKey.length !== expectedBuf.length) {
        resolve(false);
        return;
      }
      resolve(crypto.timingSafeEqual(derivedKey, expectedBuf));
    });
  });
}

function generateSessionToken() {
  return crypto.randomBytes(32).toString('hex');
}

function hashSessionToken(token) {
  return crypto.createHash('sha256').update(String(token)).digest('hex');
}

module.exports = {
  hashPassword,
  verifyPassword,
  generateSessionToken,
  hashSessionToken,
};
