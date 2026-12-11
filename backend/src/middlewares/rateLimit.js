const MAX_STORE_ENTRIES = 5000;

function getClientIp(req) {
  return req.ip || req.socket?.remoteAddress || 'unknown';
}

function pruneMap(store, isExpired) {
  for (const [key, value] of store.entries()) {
    if (isExpired(value)) store.delete(key);
  }
  // Limite rigido de memoria: se ainda exceder, remove as entradas mais antigas.
  while (store.size >= MAX_STORE_ENTRIES) {
    const oldestKey = store.keys().next().value;
    if (oldestKey === undefined) break;
    store.delete(oldestKey);
  }
}

// Rate limiter generico por janela fixa com limite de memoria (protecao contra DoS e forca bruta).
function createWindowRateLimiter({
  windowMs,
  maxRequests,
  keyGenerator = (req) => `ip:${getClientIp(req)}`,
  message = 'Muitas requisições em pouco tempo. Tente novamente em instantes.',
  code = 'RATE_LIMITED',
}) {
  const hits = new Map();

  return function windowRateLimiter(req, res, next) {
    const now = Date.now();
    if (hits.size >= MAX_STORE_ENTRIES) {
      pruneMap(hits, (entry) => entry.resetAt <= now);
    }

    const key = keyGenerator(req);
    let entry = hits.get(key);

    if (!entry || entry.resetAt <= now) {
      entry = { count: 1, resetAt: now + windowMs };
      hits.set(key, entry);
      res.set('X-RateLimit-Limit', String(maxRequests));
      res.set('X-RateLimit-Remaining', String(Math.max(0, maxRequests - entry.count)));
      return next();
    }

    if (entry.count >= maxRequests) {
      const retryAfter = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
      res.set('Retry-After', String(retryAfter));
      res.set('X-RateLimit-Limit', String(maxRequests));
      res.set('X-RateLimit-Remaining', '0');
      return res.status(429).json({
        erro: message,
        code,
        retryAfter,
      });
    }

    entry.count += 1;
    res.set('X-RateLimit-Limit', String(maxRequests));
    res.set('X-RateLimit-Remaining', String(Math.max(0, maxRequests - entry.count)));
    return next();
  };
}

// Limite global para toda a API contra floods e abuso de recursos.
function createApiRateLimiter() {
  const windowMs = Math.max(1000, Number(process.env.API_RATE_LIMIT_WINDOW_MS || 60_000));
  const maxRequests = Math.max(10, Number(process.env.API_RATE_LIMIT_MAX || 120));
  return createWindowRateLimiter({
    windowMs,
    maxRequests,
    message: 'Limite de requisições excedido. Aguarde antes de tentar novamente.',
  });
}

// Limite rigido para autenticacao (protecao contra forca bruta e credential stuffing).
function createLoginRateLimiter() {
  const windowMs = Math.max(60_000, Number(process.env.LOGIN_RATE_LIMIT_WINDOW_MS || 15 * 60_000));
  const maxRequests = Math.max(3, Number(process.env.LOGIN_RATE_LIMIT_MAX || 10));
  return createWindowRateLimiter({
    windowMs,
    maxRequests,
    keyGenerator: (req) => {
      const ip = getClientIp(req);
      const rawId = typeof req.body?.identifier === 'string' ? req.body.identifier.trim().toLowerCase().slice(0, 160) : '';
      return `login:${ip}:${rawId}`;
    },
    message: 'Muitas tentativas de login. Aguarde alguns minutos antes de tentar novamente.',
  });
}

// Limita a frequencia de emissao no totem para impedir criacao em massa de senhas.
// Usa IP como chave primaria (nao confia apenas em header controlavel pelo cliente)
// e reserva a janela antes de processar a requisicao para evitar race conditions concorrentes.
function createEmitRateLimiter(cooldownSeconds = Number(process.env.TOTEM_COOLDOWN_SECONDS || 8)) {
  const cooldownMs = Math.max(1, cooldownSeconds) * 1000;
  const lastEmitByIp = new Map();

  return function emitRateLimiter(req, res, next) {
    const key = `ip:${getClientIp(req)}`;
    const now = Date.now();

    if (lastEmitByIp.size >= MAX_STORE_ENTRIES) {
      pruneMap(lastEmitByIp, (timestamp) => now - timestamp >= cooldownMs);
    }

    const lastEmit = lastEmitByIp.get(key);
    if (lastEmit && now - lastEmit < cooldownMs) {
      const retryAfter = Math.ceil((cooldownMs - (now - lastEmit)) / 1000);
      res.set('Retry-After', String(retryAfter));
      return res.status(429).json({
        erro: `Aguarde ${retryAfter}s antes de emitir uma nova senha.`,
        code: 'RATE_LIMITED',
        retryAfter,
      });
    }

    // Reserva imediatamente para bloquear rajadas concorrentes; libera se a emissao nao concluir com 201.
    lastEmitByIp.set(key, now);
    res.on('finish', () => {
      if (res.statusCode !== 201) {
        if (lastEmitByIp.get(key) === now) {
          lastEmitByIp.delete(key);
        }
      } else {
        lastEmitByIp.set(key, Date.now());
      }
    });

    return next();
  };
}

module.exports = {
  createWindowRateLimiter,
  createApiRateLimiter,
  createLoginRateLimiter,
  createEmitRateLimiter,
};
