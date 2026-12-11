const { getLocalDateParts } = require('../utils/businessHours');

class DomainError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

// Regra de priorizacao do laboratorio: [SP] -> [SE|SG] -> [SP] -> [SE|SG]
function getPriorityOrder(lastCalledType) {
  return lastCalledType === 'SP' ? ['SE', 'SG', 'SP'] : ['SP', 'SE', 'SG'];
}

// Mapeamento declarativo das transicoes permitidas apos a primeira chamada.
const TICKET_TRANSITIONS = {
  recall: {
    allowedFrom: ['CHAMADA'],
    nextState: 'CHAMADA_NOVAMENTE',
    auditEvent: 'CHAMADA_NOVAMENTE',
    sqlUpdate: 'estado = ?, chamadas_count = chamadas_count + 1, segunda_chamada_em = NOW(3)',
  },
  start: {
    allowedFrom: ['CHAMADA', 'CHAMADA_NOVAMENTE'],
    nextState: 'EM_ATENDIMENTO',
    auditEvent: 'INICIO_ATENDIMENTO',
    sqlUpdate: 'estado = ?, inicio_atendimento_em = NOW(3)',
  },
  finish: {
    allowedFrom: ['EM_ATENDIMENTO'],
    nextState: 'ATENDIDA',
    auditEvent: 'FINALIZACAO',
    sqlUpdate: 'estado = ?, finalizada_em = NOW(3)',
  },
  noShow: {
    allowedFrom: ['CHAMADA_NOVAMENTE'],
    nextState: 'NAO_COMPARECEU',
    auditEvent: 'NAO_COMPARECEU',
    sqlUpdate: 'estado = ?, finalizada_em = NOW(3)',
  },
};

function serializeTicket(row) {
  if (!row) return null;
  return {
    id: row.id,
    number: row.codigo,
    type: row.tipo_codigo,
    status: row.estado,
    desk: row.guiche_numero ?? null,
    deskId: row.guiche_id ?? null,
    callCount: Number(row.chamadas_count ?? 0),
    isRecall: row.estado === 'CHAMADA_NOVAMENTE',
    issuedAt: row.emitida_em,
    calledAt: row.segunda_chamada_em || row.primeira_chamada_em || null,
    startedAt: row.inicio_atendimento_em || null,
    finishedAt: row.finalizada_em || null,
  };
}

// Descarta automaticamente senhas pendentes de dias anteriores antes de consultar a fila do dia.
async function discardPreviousDaysTickets(connection, today) {
  await connection.query(
    `UPDATE senhas
     SET estado = 'DESCARTADA', finalizada_em = NOW(3)
     WHERE data_referencia < ? AND estado IN ('EMITIDA', 'AGUARDANDO')`,
    [today]
  );
}

async function fetchTicketWithDesk(connection, ticketId) {
  const [rows] = await connection.query(
    `SELECT s.*, g.numero AS guiche_numero
     FROM senhas s
     LEFT JOIN guiches g ON g.id = s.guiche_id
     WHERE s.id = ?`,
    [ticketId]
  );
  return serializeTicket(rows[0] || null);
}

async function getDeskState(pool, attendantId) {
  const { isoDate: today } = getLocalDateParts();

  const [activeRows] = await pool.query(
    `SELECT s.*, g.numero AS guiche_numero
     FROM senhas s
     LEFT JOIN guiches g ON g.id = s.guiche_id
     WHERE s.atendente_id = ?
       AND s.data_referencia = ?
       AND s.estado IN ('CHAMADA', 'CHAMADA_NOVAMENTE', 'EM_ATENDIMENTO')
     ORDER BY s.id DESC
     LIMIT 1`,
    [attendantId, today]
  );

  const [queueRows] = await pool.query(
    `SELECT tipo_codigo, COUNT(*) AS total
     FROM senhas
     WHERE data_referencia = ? AND estado IN ('EMITIDA', 'AGUARDANDO')
     GROUP BY tipo_codigo`,
    [today]
  );

  const queueSummary = { SP: 0, SE: 0, SG: 0, total: 0 };
  for (const row of queueRows) {
    queueSummary[row.tipo_codigo] = Number(row.total);
    queueSummary.total += Number(row.total);
  }

  return {
    activeTicket: serializeTicket(activeRows[0] || null),
    queueSummary,
  };
}

async function callNextTicket(pool, { attendantId, deskId }) {
  const { isoDate: today } = getLocalDateParts();
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();
    await discardPreviousDaysTickets(connection, today);

    const [desks] = await connection.query(
      'SELECT id, numero, ativo FROM guiches WHERE id = ? AND ativo = 1',
      [deskId]
    );
    if (desks.length === 0) {
      throw new DomainError(404, 'DESK_NOT_FOUND', 'Guichê inválido ou inativo.');
    }

    const [active] = await connection.query(
      `SELECT id FROM senhas
       WHERE atendente_id = ? AND data_referencia = ?
         AND estado IN ('CHAMADA', 'CHAMADA_NOVAMENTE', 'EM_ATENDIMENTO')
       LIMIT 1 FOR UPDATE`,
      [attendantId, today]
    );
    if (active.length > 0) {
      throw new DomainError(
        409,
        'ACTIVE_TICKET_EXISTS',
        'Conclua ou marque como não compareceu a senha atual antes de chamar a próxima.'
      );
    }

    // Verifica qual foi o ultimo tipo chamado para alternar [SP] -> [SE|SG].
    const [lastCalledRows] = await connection.query(
      `SELECT tipo_codigo
       FROM senhas
       WHERE data_referencia = ? AND primeira_chamada_em IS NOT NULL
       ORDER BY primeira_chamada_em DESC, id DESC
       LIMIT 1`,
      [today]
    );
    const priorityOrder = getPriorityOrder(lastCalledRows[0]?.tipo_codigo || null);

    let chosenTicket = null;
    for (const typeCode of priorityOrder) {
      const [candidates] = await connection.query(
        `SELECT id FROM senhas
         WHERE data_referencia = ? AND estado IN ('EMITIDA', 'AGUARDANDO') AND tipo_codigo = ?
         ORDER BY id ASC
         LIMIT 1
         FOR UPDATE SKIP LOCKED`,
        [today, typeCode]
      );
      if (candidates.length > 0) {
        chosenTicket = candidates[0];
        break;
      }
    }

    if (!chosenTicket) {
      throw new DomainError(404, 'QUEUE_EMPTY', 'Não há senhas aguardando na fila.');
    }

    await connection.query(
      `UPDATE senhas
       SET estado = 'CHAMADA',
           chamadas_count = 1,
           guiche_id = ?,
           atendente_id = ?,
           primeira_chamada_em = NOW(3)
       WHERE id = ?`,
      [deskId, attendantId, chosenTicket.id]
    );

    await connection.query(
      'UPDATE guiches SET atendente_atual_id = ? WHERE id = ?',
      [attendantId, deskId]
    );

    await connection.query(
      `INSERT INTO auditoria_chamadas (senha_id, atendente_id, guiche_id, evento)
       VALUES (?, ?, ?, 'CHAMADA')`,
      [chosenTicket.id, attendantId, deskId]
    );

    const ticket = await fetchTicketWithDesk(connection, chosenTicket.id);
    await connection.commit();
    return ticket;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

async function transitionTicket(pool, { ticketId, attendantId, action }) {
  const rule = TICKET_TRANSITIONS[action];
  if (!rule) throw new DomainError(400, 'INVALID_ACTION', 'Ação inválida.');

  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    const [rows] = await connection.query(
      'SELECT * FROM senhas WHERE id = ? FOR UPDATE',
      [ticketId]
    );
    if (rows.length === 0) {
      throw new DomainError(404, 'TICKET_NOT_FOUND', 'Senha não encontrada.');
    }

    const current = rows[0];
    if (Number(current.atendente_id) !== Number(attendantId)) {
      throw new DomainError(403, 'FORBIDDEN', 'Esta senha está vinculada a outro atendente.');
    }

    if (!rule.allowedFrom.includes(current.estado)) {
      throw new DomainError(
        409,
        'INVALID_STATE',
        `Ação não permitida quando a senha está em ${current.estado}.`
      );
    }

    await connection.query(
      `UPDATE senhas SET ${rule.sqlUpdate} WHERE id = ?`,
      [rule.nextState, ticketId]
    );

    await connection.query(
      `INSERT INTO auditoria_chamadas (senha_id, atendente_id, guiche_id, evento)
       VALUES (?, ?, ?, ?)`,
      [ticketId, attendantId, current.guiche_id, rule.auditEvent]
    );

    const ticket = await fetchTicketWithDesk(connection, ticketId);
    await connection.commit();
    return ticket;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

module.exports = {
  DomainError,
  getDeskState,
  callNextTicket,
  transitionTicket,
};
