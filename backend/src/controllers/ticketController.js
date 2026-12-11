const { z } = require('zod');
const pool = require('../config/db');
const { getLocalDateParts, isWithinBusinessHours } = require('../utils/businessHours');

const emitSchema = z
  .object({
    type: z.enum(['SP', 'SG', 'SE']).optional(),
    tipo_codigo: z.enum(['SP', 'SG', 'SE']).optional(),
  })
  .strict()
  .refine((data) => Boolean(data.type || data.tipo_codigo), {
    message: 'O tipo da senha (SP, SG ou SE) é obrigatório.',
  });

const getStatus = (req, res) => {
  res.json({ open: isWithinBusinessHours() });
};

const emitirSenha = async (req, res) => {
  if (!isWithinBusinessHours()) {
    return res.status(403).json({
      erro: 'Atendimento fora do expediente (7h às 17h).',
      code: 'CLOSED',
    });
  }

  const parsed = emitSchema.safeParse(req.body || {});
  if (!parsed.success) {
    return res.status(400).json({ erro: parsed.error.issues[0].message });
  }

  const tipoCodigo = parsed.data.type || parsed.data.tipo_codigo;
  const { isoDate: hoje, shortDate } = getLocalDateParts();
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    const [tipos] = await connection.query(
      'SELECT codigo FROM tipos_senha WHERE codigo = ?',
      [tipoCodigo]
    );
    if (tipos.length === 0) {
      await connection.rollback();
      return res.status(404).json({ erro: 'Tipo de senha inválido.' });
    }

    const [seqs] = await connection.query(
      'SELECT ultimo_numero FROM sequenciais_diarios WHERE data_referencia = ? AND tipo_codigo = ? FOR UPDATE',
      [hoje, tipoCodigo]
    );

    let proximoNumero = 1;
    if (seqs.length > 0) {
      proximoNumero = Number(seqs[0].ultimo_numero) + 1;
      await connection.query(
        'UPDATE sequenciais_diarios SET ultimo_numero = ? WHERE data_referencia = ? AND tipo_codigo = ?',
        [proximoNumero, hoje, tipoCodigo]
      );
    } else {
      await connection.query(
        'INSERT INTO sequenciais_diarios (data_referencia, tipo_codigo, ultimo_numero) VALUES (?, ?, ?)',
        [hoje, tipoCodigo, proximoNumero]
      );
    }

    const codigo = `${shortDate}-${tipoCodigo}${String(proximoNumero).padStart(3, '0')}`;

    const [insertResult] = await connection.query(
      `INSERT INTO senhas (codigo, tipo_codigo, data_referencia, sequencial, estado)
       VALUES (?, ?, ?, ?, 'AGUARDANDO')`,
      [codigo, tipoCodigo, hoje, proximoNumero]
    );

    const senhaId = insertResult.insertId;
    await connection.query(
      `INSERT INTO auditoria_chamadas (senha_id, evento) VALUES (?, 'EMISSAO')`,
      [senhaId]
    );

    const [created] = await connection.query(
      'SELECT id, codigo, tipo_codigo, estado, emitida_em FROM senhas WHERE id = ?',
      [senhaId]
    );

    await connection.commit();

    const row = created[0];
    return res.status(201).json({
      id: row.id,
      number: row.codigo,
      type: row.tipo_codigo,
      status: row.estado,
      issuedAt: row.emitida_em,
    });
  } catch (error) {
    await connection.rollback();
    console.error('Erro ao emitir senha:', error);
    return res.status(500).json({ erro: 'Erro interno ao emitir a senha.' });
  } finally {
    connection.release();
  }
};

const getCalls = async (req, res) => {
  const rawLimit = Number.parseInt(req.query.limit, 10);
  const limit = Number.isFinite(rawLimit) ? Math.min(Math.max(rawLimit, 1), 20) : 5;
  const { isoDate: hoje } = getLocalDateParts();

  try {
    const [rows] = await pool.query(
      `SELECT
         a.id,
         s.codigo AS number,
         s.tipo_codigo AS type,
         g.numero AS desk,
         a.ocorrido_em AS calledAt,
         a.evento AS status
       FROM auditoria_chamadas a
       INNER JOIN senhas s ON s.id = a.senha_id
       LEFT JOIN guiches g ON g.id = a.guiche_id
       WHERE s.data_referencia = ?
         AND a.evento IN ('CHAMADA', 'CHAMADA_NOVAMENTE')
       ORDER BY a.id DESC
       LIMIT ?`,
      [hoje, limit + 1]
    );

    const formatted = rows.map((row) => ({
      id: row.id,
      number: row.number,
      type: row.type,
      desk: row.desk ?? 1,
      calledAt: row.calledAt,
      status: row.status,
      isRecall: row.status === 'CHAMADA_NOVAMENTE',
    }));

    return res.json({
      current: formatted[0] ?? null,
      history: formatted.slice(1, limit + 1),
    });
  } catch (error) {
    console.error('Erro ao buscar chamadas:', error);
    return res.status(500).json({ erro: 'Erro ao consultar chamadas.' });
  }
};

module.exports = {
  getStatus,
  emitirSenha,
  getCalls,
};
