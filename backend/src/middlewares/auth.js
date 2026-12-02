const jwt = require('jsonwebtoken');

function getJwtSecret() {
  return process.env.JWT_SECRET || 'nassautickets-dev-secret-change-in-prod';
}

function authenticate(req, res, next) {
  const authHeader = req.get('authorization') || '';
  const [scheme, token] = authHeader.split(' ');

  if (scheme !== 'Bearer' || !token) {
    return res.status(401).json({ erro: 'Autenticação necessária.', code: 'UNAUTHORIZED' });
  }

  try {
    const payload = jwt.verify(token, getJwtSecret());
    req.user = {
      id: payload.sub,
      nome: payload.nome,
      matricula: payload.matricula,
      perfil: payload.perfil,
    };
    return next();
  } catch {
    return res.status(401).json({ erro: 'Sessão inválida ou expirada.', code: 'UNAUTHORIZED' });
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
  getJwtSecret,
  authenticate,
  requireRole,
};
