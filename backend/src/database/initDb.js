const fs = require('node:fs');
const path = require('node:path');
const mysql = require('mysql2/promise');
require('dotenv').config();

const pool = require('../config/db');
const { hashPassword } = require('../utils/password');

const DEMO_USERS = [
  {
    nome: 'Atendente Guichê',
    matricula: '1001',
    email: 'atendente@nassautickets.com',
    perfil: 'ATENDENTE',
  },
  {
    nome: 'Gestor Laboratório',
    matricula: '1000',
    email: 'gestor@nassautickets.com',
    perfil: 'GESTOR',
  },
];

const TICKET_TYPES = [
  ['SP', 'Prioritária', 'Idosos, gestantes, pessoas com deficiência e outros casos previstos em lei', 3],
  ['SE', 'Retirada de exames', 'Para buscar resultados de exames já realizados', 2],
  ['SG', 'Geral', 'Atendimento geral', 1],
];

const DESKS = [
  [1, 'Guichê 01', 1],
  [2, 'Guichê 02', 1],
  [3, 'Guichê 03', 1],
  [4, 'Guichê 04', 1],
];

async function initMysqlSchema() {
  const schemaPath = path.join(__dirname, '..', '..', 'database', 'schema.sql');
  const schemaSql = fs.readFileSync(schemaPath, 'utf8');

  const connection = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    multipleStatements: true,
  });

  try {
    await connection.query(schemaSql);
  } finally {
    await connection.end();
  }
}

async function seedViaPool() {
  const isMysql = pool.client === 'mysql';

  for (const [codigo, nome, descricao, peso] of TICKET_TYPES) {
    if (isMysql) {
      await pool.query(
        `INSERT INTO tipos_senha (codigo, nome, descricao, peso_prioridade)
         VALUES (?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE nome = VALUES(nome), descricao = VALUES(descricao), peso_prioridade = VALUES(peso_prioridade)`,
        [codigo, nome, descricao, peso]
      );
    } else {
      await pool.query(
        `INSERT INTO tipos_senha (codigo, nome, descricao, peso_prioridade)
         VALUES (?, ?, ?, ?)
         ON CONFLICT(codigo) DO UPDATE SET nome = excluded.nome, descricao = excluded.descricao, peso_prioridade = excluded.peso_prioridade`,
        [codigo, nome, descricao, peso]
      );
    }
  }

  for (const [numero, descricao, ativo] of DESKS) {
    if (isMysql) {
      await pool.query(
        `INSERT INTO guiches (numero, descricao, ativo)
         VALUES (?, ?, ?)
         ON DUPLICATE KEY UPDATE descricao = VALUES(descricao), ativo = VALUES(ativo)`,
        [numero, descricao, ativo]
      );
    } else {
      await pool.query(
        `INSERT INTO guiches (numero, descricao, ativo)
         VALUES (?, ?, ?)
         ON CONFLICT(numero) DO UPDATE SET descricao = excluded.descricao, ativo = excluded.ativo`,
        [numero, descricao, ativo]
      );
    }
  }

  const passwordHash = hashPassword('123456');
  for (const user of DEMO_USERS) {
    if (isMysql) {
      await pool.query(
        `INSERT INTO usuarios (nome, matricula, email, senha_hash, perfil, ativo)
         VALUES (?, ?, ?, ?, ?, 1)
         ON DUPLICATE KEY UPDATE nome = VALUES(nome), senha_hash = VALUES(senha_hash), perfil = VALUES(perfil), ativo = 1`,
        [user.nome, user.matricula, user.email, passwordHash, user.perfil]
      );
    } else {
      await pool.query(
        `INSERT INTO usuarios (nome, matricula, email, senha_hash, perfil, ativo)
         VALUES (?, ?, ?, ?, ?, 1)
         ON CONFLICT(email) DO UPDATE SET nome = excluded.nome, senha_hash = excluded.senha_hash, perfil = excluded.perfil, ativo = 1`,
        [user.nome, user.matricula, user.email, passwordHash, user.perfil]
      );
    }
  }
}

async function initDatabase() {
  if (pool.client === 'mysql') {
    await initMysqlSchema();
  }
  await seedViaPool();

  console.log(`Banco de dados nassauTickets inicializado com sucesso (modo: ${pool.client}).`);
  if (pool.dbPath) {
    console.log(`Arquivo SQLite: ${pool.dbPath}`);
  }
  console.log('Usuarios demo criados (senha padrao: 123456):');
  console.log(' - atendente@nassautickets.com (matricula 1001)');
  console.log(' - gestor@nassautickets.com (matricula 1000)');

  if (typeof pool.end === 'function') {
    await pool.end();
  }
}

initDatabase().catch((error) => {
  console.error('Erro ao inicializar banco de dados:', error.message);
  process.exit(1);
});
