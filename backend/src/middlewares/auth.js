const crypto = require('node:crypto');
const jwt = require('jsonwebtoken');
const pool = require('../config/db');

const JWT_ALGORITHM = 'HS256';
const MIN_SECRET_LENGTH = 32;
const PLACEHOLDER_SECRETS = new Set([
  'troque-esta-chave-secreta-em-producao',
  'nassautickets-dev-secret-change-in-prod',
  'secret',
  'changeme',
]);

let cachedJwtSecret = null;

// Armazena JTIs revogados ate a expiracao natural do token (limpeza periodica).
const revokedTokens = new Map();
const MAX_REVOKED_ENTRIES = 10000;

function pruneRevokedTokens(nowSec = Math.floor(Date.now() / 1000)) {
  for (const [jti, exp] of revokedTokens.entries()) {
    if (exp <= nowSec) revokedTokens.delete(jti);
  }
}

function revokeToken(jti, exp) {
  if (!jti) return;
  const nowSec = Math.floor(Date.now() / 1000);
  if (revokedTokens.size >= MAX_REVOKED_ENTRIES) {
    pruneRevokedTokens(nowSec);
  }
  const expiresAt = Number.isFinite(exp) && exp > nowSec ? exp : nowSec + 8 * 3600;
  revokedTokens.set(jti, expiresAt);
}

function isTokenRevoked(jti) {
  if (!jti) return false;
  const exp = revokedTokens.get(jti);
  if (!exp) return false;
  if (exp <= Math.floor(Date.now() / 1000)) {
    revokedTokens.delete(jti);
    return false;
  }
  return true;
}

function getJwtSecret() {
  if (cachedJwtSecret) return cachedJwtSecret;

  const envSecret = (process.env.JWT_SECRET || '').trim();
  const isProd = process.env.NODE_ENV === 'production';

  if (envSecret && !PLACEHOLDER_SECRETS.has(envSecret)) {
    if (isProd && envSecret.length < MIN_SECRET_LENGTH) {
      throw new Error(
        `JWT_SECRET deve ter pelo menos ${MIN_SECRET_LENGTH} caracteres em producao.`
      );
    }
    cachedJwtSecret = envSecret;
    return cachedJwtSecret;
  }

  if (isProd) {
    throw new Error(
      'JWT_SECRET ausente ou usando valor padrao inseguro em producao. Configure uma chave forte no ambiente.'
    );
  }

  // Em desenvolvimento, gera segredo efemero forte por processo em vez de chave fixa no codigo.
  cachedJwtSecret = crypto.randomBytes(32).toString('hex');
  console.warn(
    '[SECURITY] JWT_SECRET nao configurado ou padrao detectado; usando chave efemera aleatoria para esta sessao de desenvolvimento.'
  );
  return cachedJwtSecret;
}

async function authenticate(req, res, next) {
  const authHeader = req.get('authorization') || '';
  const parts = authHeader.trim().split(/\s+/);
  const [scheme, token] = parts;

  if (parts.length !== 2 || scheme !== 'Bearer' || !token) {
    return res.status(401).json({ erro: 'Autenticação necessária.', code: 'UNAUTHORIZED' });
  }

  let payload;
  try {
    payload = jwt.verify(token, getJwtSecret(), {
      algorithms: [JWT_ALGORITHM],
    });
  } catch {
    return res.status(401).json({ erro: 'Sessão inválida ou expirada.', code: 'UNAUTHORIZED' });
  }

  if (payload.jti && isTokenRevoked(payload.jti)) {
    return res.status(401).json({ erro: 'Sessão encerrada. Faça login novamente.', code: 'UNAUTHORIZED' });
  }

  const userId = Number(payload.sub);
  if (!Number.isInteger(userId) || userId <= 0) {
    return res.status(401).json({ erro: 'Sessão inválida.', code: 'UNAUTHORIZED' });
  }

  try {
    // Valida no banco se o usuario continua ativo e usa o perfil atualizado (evita privilegios obsoletos).
    const [users] = await pool.query(
      'SELECT id, nome, matricula, perfil, ativo FROM usuarios WHERE id = ? LIMIT 1',
      [userId]
    );
    if (users.length === 0 || !users[0].ativo) {
      return res.status(401).json({ erro: 'Usuário inativo ou não encontrado.', code: 'UNAUTHORIZED' });
    }

    const dbUser = users[0];
    req.user = {
      id: Number(dbUser.id),
      nome: dbUser.nome,
      matricula: dbUser.matricula,
      perfil: dbUser.perfil,
      tokenJti: payload.jti || null,
      tokenExp: payload.exp || null,
    };
    return next();
  } catch (error) {
    console.error('Erro ao validar usuario autenticado:', error);
    return res.status(500).json({ erro: 'Erro interno ao validar sessão.' });
  }
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.perfil)) {
      return res.status(403).json({ erro: 'Permissão insuficiente.', code: 'FORBIDDEN' });
    }
    return next();
  };
}

module.exports = {
  JWT_ALGORITHM,
  getJwtSecret,
  revokeToken,
  authenticate,
  requireRole,
};
