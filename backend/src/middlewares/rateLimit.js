// Limita a frequencia de emissao no totem para impedir criacao em massa de senhas.
function createEmitRateLimiter(cooldownSeconds = Number(process.env.TOTEM_COOLDOWN_SECONDS || 8)) {
  const cooldownMs = Math.max(1, cooldownSeconds) * 1000;
  const lastEmitByClient = new Map();

  return function emitRateLimiter(req, res, next) {
    const clientHeader = req.get('x-totem-client');
    const key = clientHeader ? `client:${clientHeader}` : `ip:${req.ip}`;
    const now = Date.now();

    // Limpa entradas expiradas ocasionalmente para evitar crescimento indefinido em memoria.
    if (lastEmitByClient.size > 500) {
      for (const [entryKey, timestamp] of lastEmitByClient.entries()) {
        if (now - timestamp >= cooldownMs) lastEmitByClient.delete(entryKey);
      }
    }

    const lastEmit = lastEmitByClient.get(key);
    if (lastEmit && now - lastEmit < cooldownMs) {
      const retryAfter = Math.ceil((cooldownMs - (now - lastEmit)) / 1000);
      res.set('Retry-After', String(retryAfter));
      return res.status(429).json({
        erro: `Aguarde ${retryAfter}s antes de emitir uma nova senha.`,
        code: 'RATE_LIMITED',
        retryAfter,
      });
    }

    // Registra apenas quando a emissao e de fato concluida com sucesso (201).
    res.on('finish', () => {
      if (res.statusCode === 201) {
        lastEmitByClient.set(key, Date.now());
      }
    });

    return next();
  };
}

module.exports = { createEmitRateLimiter };
