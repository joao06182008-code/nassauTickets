const pool = require('../config/db');
const { DomainError } = require('./queueService');
const { hashPassword } = require('../utils/password');
const { getLocalDateParts } = require('../utils/businessHours');

function serializeUser(row) {
  return {
    id: Number(row.id),
    name: row.nome,
    registration: row.matricula,
    email: row.email,
    role: row.perfil,
    active: Boolean(row.ativo),
    createdAt: row.criado_em,
  };
}

function serializeDesk(row) {
  return {
    id: Number(row.id),
    number: Number(row.numero),
    label: row.descricao,
    active: Boolean(row.ativo),
    attendantId: row.atendente_atual_id ? Number(row.atendente_atual_id) : null,
    attendantName: row.atendente_nome || null,
  };
}

function serializeTicketType(row) {
  return {
    code: row.codigo,
    label: row.nome,
    description: row.descricao,
    priorityWeight: Number(row.peso_prioridade),
  };
}

async function listUsers(db = pool) {
  const [rows] = await db.query(
    `SELECT id, nome, matricula, email, perfil, ativo, criado_em
     FROM usuarios
     ORDER BY ativo DESC, perfil DESC, nome ASC`
  );
  return rows.map(serializeUser);
}

async function ensureUniqueUser(db, { email, registration, ignoreId = null }) {
  const params = [email, registration];
  let sql = 'SELECT id, email, matricula FROM usuarios WHERE (LOWER(email) = LOWER(?) OR matricula = ?)';
  if (ignoreId !== null) {
    sql += ' AND id <> ?';
    params.push(ignoreId);
  }
  sql += ' LIMIT 1';

  const [existing] = await db.query(sql, params);
  if (existing.length > 0) {
    const conflict = existing[0];
    if (String(conflict.matricula) === String(registration)) {
      throw new DomainError(409, 'DUPLICATE_REGISTRATION', 'Já existe um usuário cadastrado com esta matrícula.');
    }
    throw new DomainError(409, 'DUPLICATE_EMAIL', 'Já existe um usuário cadastrado com este e-mail.');
  }
}

async function countOtherActiveManagers(db, excludeUserId) {
  const [rows] = await db.query(
    `SELECT COUNT(*) AS total
     FROM usuarios
     WHERE perfil = 'GESTOR' AND ativo = 1 AND id <> ?`,
    [excludeUserId]
  );
  return Number(rows[0]?.total ?? 0);
}

async function createUser(db = pool, { name, registration, email, password, role }) {
  const cleanEmail = email.trim().toLowerCase();
  const cleanRegistration = registration.trim();

  await ensureUniqueUser(db, { email: cleanEmail, registration: cleanRegistration });

  const passwordHash = hashPassword(password);
  const [result] = await db.query(
    `INSERT INTO usuarios (nome, matricula, email, senha_hash, perfil, ativo)
     VALUES (?, ?, ?, ?, ?, 1)`,
    [name.trim(), cleanRegistration, cleanEmail, passwordHash, role]
  );

  const [rows] = await db.query(
    'SELECT id, nome, matricula, email, perfil, ativo, criado_em FROM usuarios WHERE id = ?',
    [result.insertId]
  );
  return serializeUser(rows[0]);
}

async function updateUser(db = pool, userId, payload, actorId) {
  const [rows] = await db.query(
    'SELECT id, nome, matricula, email, perfil, ativo, criado_em FROM usuarios WHERE id = ? LIMIT 1',
    [userId]
  );
  if (rows.length === 0) {
    throw new DomainError(404, 'USER_NOT_FOUND', 'Usuário não encontrado.');
  }

  const current = rows[0];
  const nextName = payload.name !== undefined ? payload.name.trim() : current.nome;
  const nextRegistration = payload.registration !== undefined ? payload.registration.trim() : current.matricula;
  const nextEmail = payload.email !== undefined ? payload.email.trim().toLowerCase() : current.email;
  const nextRole = payload.role !== undefined ? payload.role : current.perfil;
  const nextActive = payload.active !== undefined ? (payload.active ? 1 : 0) : Number(current.ativo);

  if (Number(actorId) === Number(userId) && nextActive === 0) {
    throw new DomainError(400, 'SELF_DEACTIVATE', 'Você não pode desativar o próprio usuário.');
  }

  const losingManagerAccess = current.perfil === 'GESTOR' && (nextRole !== 'GESTOR' || nextActive === 0);
  if (losingManagerAccess) {
    const remainingManagers = await countOtherActiveManagers(db, userId);
    if (remainingManagers === 0) {
      throw new DomainError(
        409,
        'LAST_MANAGER',
        'O sistema precisa manter pelo menos um gestor ativo.'
      );
    }
  }

  await ensureUniqueUser(db, {
    email: nextEmail,
    registration: nextRegistration,
    ignoreId: userId,
  });

  if (payload.password) {
    const passwordHash = hashPassword(payload.password);
    await db.query(
      `UPDATE usuarios
       SET nome = ?, matricula = ?, email = ?, perfil = ?, ativo = ?, senha_hash = ?
       WHERE id = ?`,
      [nextName, nextRegistration, nextEmail, nextRole, nextActive, passwordHash, userId]
    );
  } else {
    await db.query(
      `UPDATE usuarios
       SET nome = ?, matricula = ?, email = ?, perfil = ?, ativo = ?
       WHERE id = ?`,
      [nextName, nextRegistration, nextEmail, nextRole, nextActive, userId]
    );
  }

  const [updated] = await db.query(
    'SELECT id, nome, matricula, email, perfil, ativo, criado_em FROM usuarios WHERE id = ?',
    [userId]
  );
  return serializeUser(updated[0]);
}

async function listDesks(db = pool) {
  const [rows] = await db.query(
    `SELECT g.id, g.numero, g.descricao, g.ativo, g.atendente_atual_id, u.nome AS atendente_nome
     FROM guiches g
     LEFT JOIN usuarios u ON u.id = g.atendente_atual_id
     ORDER BY g.numero ASC`
  );
  return rows.map(serializeDesk);
}

async function ensureUniqueDeskNumber(db, number, ignoreId = null) {
  const params = [number];
  let sql = 'SELECT id FROM guiches WHERE numero = ?';
  if (ignoreId !== null) {
    sql += ' AND id <> ?';
    params.push(ignoreId);
  }
  sql += ' LIMIT 1';

  const [existing] = await db.query(sql, params);
  if (existing.length > 0) {
    throw new DomainError(409, 'DUPLICATE_DESK', `Já existe um guichê cadastrado com o número ${number}.`);
  }
}

async function createDesk(db = pool, { number, label }) {
  await ensureUniqueDeskNumber(db, number);

  const [result] = await db.query(
    'INSERT INTO guiches (numero, descricao, ativo) VALUES (?, ?, 1)',
    [number, label.trim()]
  );

  const [rows] = await db.query(
    `SELECT g.id, g.numero, g.descricao, g.ativo, g.atendente_atual_id, u.nome AS atendente_nome
     FROM guiches g
     LEFT JOIN usuarios u ON u.id = g.atendente_atual_id
     WHERE g.id = ?`,
    [result.insertId]
  );
  return serializeDesk(rows[0]);
}

async function updateDesk(db = pool, deskId, payload) {
  const [rows] = await db.query(
    'SELECT id, numero, descricao, ativo, atendente_atual_id FROM guiches WHERE id = ? LIMIT 1',
    [deskId]
  );
  if (rows.length === 0) {
    throw new DomainError(404, 'DESK_NOT_FOUND', 'Guichê não encontrado.');
  }

  const current = rows[0];
  const nextNumber = payload.number !== undefined ? payload.number : Number(current.numero);
  const nextLabel = payload.label !== undefined ? payload.label.trim() : current.descricao;
  const nextActive = payload.active !== undefined ? (payload.active ? 1 : 0) : Number(current.ativo);

  if (nextActive === 0) {
    const { isoDate: today } = getLocalDateParts();
    const [inUse] = await db.query(
      `SELECT id FROM senhas
       WHERE guiche_id = ?
         AND data_referencia = ?
         AND estado IN ('CHAMADA', 'CHAMADA_NOVAMENTE', 'EM_ATENDIMENTO')
       LIMIT 1`,
      [deskId, today]
    );
    if (inUse.length > 0) {
      throw new DomainError(
        409,
        'DESK_IN_USE',
        'Não é possível desativar um guichê com atendimento em andamento.'
      );
    }
  }

  await ensureUniqueDeskNumber(db, nextNumber, deskId);

  await db.query(
    `UPDATE guiches
     SET numero = ?, descricao = ?, ativo = ?, atendente_atual_id = CASE WHEN ? = 0 THEN NULL ELSE atendente_atual_id END
     WHERE id = ?`,
    [nextNumber, nextLabel, nextActive, nextActive, deskId]
  );

  const [updated] = await db.query(
    `SELECT g.id, g.numero, g.descricao, g.ativo, g.atendente_atual_id, u.nome AS atendente_nome
     FROM guiches g
     LEFT JOIN usuarios u ON u.id = g.atendente_atual_id
     WHERE g.id = ?`,
    [deskId]
  );
  return serializeDesk(updated[0]);
}

async function listTicketTypes(db = pool) {
  const [rows] = await db.query(
    `SELECT codigo, nome, descricao, peso_prioridade
     FROM tipos_senha
     ORDER BY peso_prioridade DESC, codigo ASC`
  );
  return rows.map(serializeTicketType);
}

async function updateTicketType(db = pool, code, { label, description }) {
  const cleanCode = String(code || '').trim().toUpperCase();
  const [rows] = await db.query(
    'SELECT codigo FROM tipos_senha WHERE codigo = ? LIMIT 1',
    [cleanCode]
  );
  if (rows.length === 0) {
    throw new DomainError(404, 'TICKET_TYPE_NOT_FOUND', 'Tipo de senha não encontrado.');
  }

  await db.query(
    'UPDATE tipos_senha SET nome = ?, descricao = ? WHERE codigo = ?',
    [label.trim(), description.trim(), cleanCode]
  );

  const [updated] = await db.query(
    'SELECT codigo, nome, descricao, peso_prioridade FROM tipos_senha WHERE codigo = ?',
    [cleanCode]
  );
  return serializeTicketType(updated[0]);
}

async function discardPendingTickets(db = pool, actorId) {
  const { isoDate: today } = getLocalDateParts();
  const connection = await db.getConnection();

  try {
    await connection.beginTransaction();

    const [pending] = await connection.query(
      `SELECT id
       FROM senhas
       WHERE data_referencia <= ?
         AND estado IN ('EMITIDA', 'AGUARDANDO')
       FOR UPDATE`,
      [today]
    );

    if (pending.length === 0) {
      await connection.commit();
      return { discardedCount: 0 };
    }

    const ids = pending.map((row) => row.id);
    const placeholders = ids.map(() => '?').join(', ');

    await connection.query(
      `UPDATE senhas
       SET estado = 'DESCARTADA', finalizada_em = NOW(3)
       WHERE id IN (${placeholders})`,
      ids
    );

    for (const id of ids) {
      await connection.query(
        `INSERT INTO auditoria_chamadas (senha_id, atendente_id, evento)
         VALUES (?, ?, 'DESCARTADA')`,
        [id, actorId]
      );
    }

    await connection.commit();
    return { discardedCount: ids.length };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

module.exports = {
  listUsers,
  createUser,
  updateUser,
  listDesks,
  createDesk,
  updateDesk,
  listTicketTypes,
  updateTicketType,
  discardPendingTickets,
};
