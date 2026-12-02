const crypto = require('node:crypto');

const KEY_LENGTH = 64;

// Gera hash scrypt nativo do Node.js (evita dependencia de compilacao nativa do bcrypt).
function hashPassword(plainText) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(String(plainText), salt, KEY_LENGTH).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

function verifyPassword(plainText, storedHash) {
  if (!storedHash || !storedHash.startsWith('scrypt:')) return false;

  const [, salt, originalHex] = storedHash.split(':');
  if (!salt || !originalHex) return false;

  const derived = crypto.scryptSync(String(plainText), salt, KEY_LENGTH);
  const original = Buffer.from(originalHex, 'hex');

  if (derived.length !== original.length) return false;
  return crypto.timingSafeEqual(derived, original);
}

module.exports = {
  hashPassword,
  verifyPassword,
};
