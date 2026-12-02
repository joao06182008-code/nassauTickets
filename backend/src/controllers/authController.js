const jwt = require('jsonwebtoken');
const { z } = require('zod');
const pool = require('../config/db');
const { getJwtSecret } = require('../middlewares/auth');
const { verifyPassword } = require('../utils/password');

const loginSchema = z.object({
  identifier: z.string().trim().min(1, 'Informe seu e-mail ou matrícula.'),
  password: z.string().min(1, 'Informe sua senha.'),
});

async function fetchActiveDesks() {
  const [rows] = await pool.query(
    'SELECT id, numero, descricao, atendente_atual_id FROM guiches WHERE ativo = 1 ORDER BY numero ASC'
  );
  return rows.map((row) => ({
    id: row.id,
    number: row.numero,
    label: row.descricao,
    attendantId: row.atendente_atual_id,
  }));
}

const login = async (req, res) => {
  const parsed = loginSchema.safeParse(req.body || {});
  if (!parsed.success) {
    return res.status(400).json({ erro: parsed.error.issues[0].message });
  }

  const { identifier, password } = parsed.data;

  try {
    const [users] = await pool.query(
      `SELECT id, nome, matricula, email, senha_hash, perfil, ativo
       FROM usuarios
       WHERE (email = ? OR matricula = ?) AND ativo = 1
       LIMIT 1`,
      [identifier, identifier]
    );

    if (users.length === 0) {
      return res.status(401).json({ erro: 'Credenciais inválidas.', code: 'INVALID_CREDENTIALS' });
    }

    const user = users[0];
    const validPassword = verifyPassword(password, user.senha_hash);
    if (!validPassword) {
      return res.status(401).json({ erro: 'Credenciais inválidas.', code: 'INVALID_CREDENTIALS' });
    }

    const token = jwt.sign(
      {
        sub: user.id,
        nome: user.nome,
        matricula: user.matricula,
        perfil: user.perfil,
      },
      getJwtSecret(),
      { expiresIn: process.env.JWT_EXPIRES_IN || '8h' }
    );

    const desks = await fetchActiveDesks();

    return res.json({
      token,
      user: {
        id: user.id,
        name: user.nome,
        registration: user.matricula,
        email: user.email,
        role: user.perfil,
      },
      desks,
    });
  } catch (error) {
    console.error('Erro ao realizar login:', error);
    return res.status(500).json({ erro: 'Erro interno ao autenticar.' });
  }
};

const me = async (req, res) => {
  try {
    const [users] = await pool.query(
      'SELECT id, nome, matricula, email, perfil FROM usuarios WHERE id = ? AND ativo = 1 LIMIT 1',
      [req.user.id]
    );
    if (users.length === 0) {
      return res.status(401).json({ erro: 'Usuário inativo ou não encontrado.' });
    }

    const user = users[0];
    const desks = await fetchActiveDesks();

    return res.json({
      user: {
        id: user.id,
        name: user.nome,
        registration: user.matricula,
        email: user.email,
        role: user.perfil,
      },
      desks,
    });
  } catch (error) {
    console.error('Erro ao carregar perfil:', error);
    return res.status(500).json({ erro: 'Erro interno ao validar sessão.' });
  }
};

const listDesks = async (req, res) => {
  try {
    const desks = await fetchActiveDesks();
    return res.json({ desks });
  } catch (error) {
    console.error('Erro ao listar guichês:', error);
    return res.status(500).json({ erro: 'Erro ao listar guichês.' });
  }
};

module.exports = {
  login,
  me,
  listDesks,
};
