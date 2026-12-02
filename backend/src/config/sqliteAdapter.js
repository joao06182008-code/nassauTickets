const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

const SQLITE_SCHEMA = `
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS tipos_senha (
  codigo TEXT PRIMARY KEY,
  nome TEXT NOT NULL,
  descricao TEXT NOT NULL,
  peso_prioridade INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS sequenciais_diarios (
  data_referencia TEXT NOT NULL,
  tipo_codigo TEXT NOT NULL,
  ultimo_numero INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (data_referencia, tipo_codigo),
  FOREIGN KEY (tipo_codigo) REFERENCES tipos_senha (codigo)
);

CREATE TABLE IF NOT EXISTS usuarios (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nome TEXT NOT NULL,
  matricula TEXT NOT NULL UNIQUE,
  email TEXT NOT NULL UNIQUE,
  senha_hash TEXT NOT NULL,
  perfil TEXT NOT NULL DEFAULT 'ATENDENTE',
  ativo INTEGER NOT NULL DEFAULT 1,
  criado_em TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS guiches (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  numero INTEGER NOT NULL UNIQUE,
  descricao TEXT NOT NULL,
  ativo INTEGER NOT NULL DEFAULT 1,
  atendente_atual_id INTEGER NULL,
  FOREIGN KEY (atendente_atual_id) REFERENCES usuarios (id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS senhas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  codigo TEXT NOT NULL UNIQUE,
  tipo_codigo TEXT NOT NULL,
  data_referencia TEXT NOT NULL,
  sequencial INTEGER NOT NULL,
  estado TEXT NOT NULL DEFAULT 'EMITIDA',
  chamadas_count INTEGER NOT NULL DEFAULT 0,
  guiche_id INTEGER NULL,
  atendente_id INTEGER NULL,
  emitida_em TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  primeira_chamada_em TEXT NULL,
  segunda_chamada_em TEXT NULL,
  inicio_atendimento_em TEXT NULL,
  finalizada_em TEXT NULL,
  FOREIGN KEY (tipo_codigo) REFERENCES tipos_senha (codigo),
  FOREIGN KEY (guiche_id) REFERENCES guiches (id) ON DELETE SET NULL,
  FOREIGN KEY (atendente_id) REFERENCES usuarios (id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_senhas_fila
  ON senhas (data_referencia, estado, tipo_codigo, id);

CREATE TABLE IF NOT EXISTS auditoria_chamadas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  senha_id INTEGER NOT NULL,
  atendente_id INTEGER NULL,
  guiche_id INTEGER NULL,
  evento TEXT NOT NULL,
  ocorrido_em TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  FOREIGN KEY (senha_id) REFERENCES senhas (id) ON DELETE CASCADE,
  FOREIGN KEY (atendente_id) REFERENCES usuarios (id) ON DELETE SET NULL,
  FOREIGN KEY (guiche_id) REFERENCES guiches (id) ON DELETE SET NULL
);
`;

function adaptSqlForSqlite(sql) {
  return sql
    .replace(/\bFOR UPDATE\s+SKIP LOCKED\b/gi, '')
    .replace(/\bFOR UPDATE\b/gi, '')
    .replace(/\bNOW\(3\)/gi, "strftime('%Y-%m-%dT%H:%M:%fZ', 'now')");
}

function normalizeParams(params = []) {
  return params.map((value) => (value === undefined ? null : value));
}

function runStatement(db, sql, params = []) {
  const adapted = adaptSqlForSqlite(sql).trim();
  const normalized = normalizeParams(params);
  const stmt = db.prepare(adapted);

  if (/^(SELECT|WITH|PRAGMA)\b/i.test(adapted)) {
    return [stmt.all(...normalized)];
  }

  const info = stmt.run(...normalized);
  return [{
    insertId: Number(info.lastInsertRowid),
    affectedRows: Number(info.changes),
  }];
}

function createSqlitePool(dbPath) {
  const resolvedPath = path.resolve(dbPath);
  fs.mkdirSync(path.dirname(resolvedPath), { recursive: true });

  const db = new DatabaseSync(resolvedPath);
  db.exec(SQLITE_SCHEMA);

  return {
    client: 'sqlite',
    dbPath: resolvedPath,
    async query(sql, params = []) {
      return runStatement(db, sql, params);
    },
    async getConnection() {
      let inTransaction = false;
      return {
        async beginTransaction() {
          db.exec('BEGIN IMMEDIATE');
          inTransaction = true;
        },
        async query(sql, params = []) {
          return runStatement(db, sql, params);
        },
        async commit() {
          if (inTransaction) {
            db.exec('COMMIT');
            inTransaction = false;
          }
        },
        async rollback() {
          if (inTransaction) {
            db.exec('ROLLBACK');
            inTransaction = false;
          }
        },
        release() {
          // Conexao unica local no SQLite: nao precisa devolver para pool.
        },
      };
    },
    async end() {
      db.close();
    },
  };
}

module.exports = {
  createSqlitePool,
  SQLITE_SCHEMA,
};
