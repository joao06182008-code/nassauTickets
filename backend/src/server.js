const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
require('dotenv').config();

const pool = require('./config/db');
const { getJwtSecret } = require('./middlewares/auth');
const { createApiRateLimiter } = require('./middlewares/rateLimit');
const ticketRoutes = require('./routes/ticketRoutes');
const authRoutes = require('./routes/authRoutes');
const deskRoutes = require('./routes/deskRoutes');
const adminRoutes = require('./routes/adminRoutes');
const reportRoutes = require('./routes/reportRoutes');

// Valida configuracao de segredo JWT na inicializacao (fail-fast em producao).
getJwtSecret();

const app = express();
const PORT = process.env.PORT || 3001;

app.disable('x-powered-by');

// Habilita trust proxy apenas quando explicitamente configurado (evita spoofing de X-Forwarded-For).
if (process.env.TRUST_PROXY) {
  const trustProxy = process.env.TRUST_PROXY === 'true'
    ? 1
    : Number.isFinite(Number(process.env.TRUST_PROXY))
      ? Number(process.env.TRUST_PROXY)
      : process.env.TRUST_PROXY;
  app.set('trust proxy', trustProxy);
}

app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'none'"],
        frameAncestors: ["'none'"],
      },
    },
    crossOriginResourcePolicy: { policy: 'same-origin' },
    referrerPolicy: { policy: 'no-referrer' },
  })
);

const allowedOrigins = (process.env.CORS_ORIGIN || 'http://localhost:5173')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(
  cors({
    origin(origin, callback) {
      // Permite requisicoes sem header Origin (ex.: health checks ou ferramentas locais) e origens na whitelist.
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Totem-Client'],
    maxAge: 600,
  })
);

// Limita tamanho do payload JSON para prevenir abuso de memoria / DoS.
app.use(express.json({ limit: '16kb' }));

// Rate limiting global em todas as rotas da API.
app.use('/api', createApiRateLimiter());

// Rota de saude sem exposicao de detalhes internos do banco ou mensagens de erro.
app.get('/api/health', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    return res.json({ status: 'ok' });
  } catch (error) {
    console.error('Falha no health check:', error);
    return res.status(503).json({ status: 'unavailable' });
  }
});

// Rotas da aplicacao
app.use('/api', ticketRoutes);
app.use('/api', authRoutes);
app.use('/api', adminRoutes);
app.use('/api', reportRoutes);
app.use('/api', deskRoutes);

app.use((req, res) => {
  res.status(404).json({ erro: 'Rota não encontrada.' });
});

// Tratamento global de erros (inclui JSON malformado e evita vazamento de stack traces).
app.use((err, req, res, next) => {
  if (err && err.type === 'entity.too.large') {
    return res.status(413).json({ erro: 'Corpo da requisição excede o limite permitido.' });
  }
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({ erro: 'JSON inválido no corpo da requisição.' });
  }
  console.error('Erro não tratado na API:', err);
  return res.status(500).json({ erro: 'Erro interno do servidor.' });
});

app.listen(PORT, () => {
  console.log(`Servidor nassauTickets rodando na porta ${PORT}`);
});
