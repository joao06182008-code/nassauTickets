const crypto = require('node:crypto');

const KEY_LENGTH = 64;
const MAX_PASSWORD_LENGTH = 128;
const SCRYPT_OPTIONS = { N: 16384, r: 8, p: 1 };

// Gera hash scrypt nativo do Node.js (evita dependencia de compilacao nativa do bcrypt).
function hashPassword(plainText) {
  const value = String(plainText);
  if (value.length === 0 || value.length > MAX_PASSWORD_LENGTH) {
    throw new Error(`A senha deve ter entre 1 e ${MAX_PASSWORD_LENGTH} caracteres.`);
  }
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(value, salt, KEY_LENGTH, SCRYPT_OPTIONS).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

function verifyPassword(plainText, storedHash) {
  const value = String(plainText ?? '');
  if (!value || value.length > MAX_PASSWORD_LENGTH) return false;
  if (!storedHash || typeof storedHash !== 'string' || !storedHash.startsWith('scrypt:')) return false;

  const parts = storedHash.split(':');
  if (parts.length !== 3) return false;
  const [, salt, originalHex] = parts;
  if (!salt || !originalHex || !/^[0-9a-f]+$/i.test(originalHex)) return false;

  const derived = crypto.scryptSync(value, salt, KEY_LENGTH, SCRYPT_OPTIONS);
  const original = Buffer.from(originalHex, 'hex');

  if (derived.length !== original.length) return false;
  return crypto.timingSafeEqual(derived, original);
}

// Hash ficticio pre-computado para equalizar tempo de resposta quando o usuario nao existe.
const DUMMY_PASSWORD_HASH = hashPassword(crypto.randomBytes(24).toString('hex'));

module.exports = {
  MAX_PASSWORD_LENGTH,
  DUMMY_PASSWORD_HASH,
  hashPassword,
  verifyPassword,
};
