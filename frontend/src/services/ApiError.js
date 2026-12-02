// Erro padronizado usado pelos servicos de API.
// Códigos possíveis:
//   CLOSED              -> laboratório fora do expediente (403)
//   RATE_LIMITED        -> emissão bloqueada temporariamente por cooldown (429)
//   UNAUTHORIZED        -> sessão ausente ou expirada (401)
//   FORBIDDEN           -> usuário sem permissão (403)
//   INVALID_CREDENTIALS -> login ou senha incorretos (401)
//   QUEUE_EMPTY         -> não há senhas aguardando (404)
//   CONFLICT            -> estado incompatível com a ação (409)
//   UNAVAILABLE         -> backend ou banco de dados indisponível
export class ApiError extends Error {
  constructor(code, { message = code, retryAfter = null, status = null } = {}) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.retryAfter = retryAfter;
    this.status = status;
  }
}
