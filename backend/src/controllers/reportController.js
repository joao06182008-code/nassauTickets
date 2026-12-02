const { z } = require('zod');
const pool = require('../config/db');
const { DomainError } = require('../services/queueService');
const { getPeriodReport } = require('../services/reportService');

const querySchema = z.object({
  mode: z.enum(['daily', 'monthly']).optional().default('daily'),
  date: z.string().trim().optional(),
  month: z.string().trim().optional(),
  type: z.enum(['SP', 'SE', 'SG']).optional(),
  status: z
    .enum([
      'EMITIDA',
      'AGUARDANDO',
      'CHAMADA',
      'CHAMADA_NOVAMENTE',
      'EM_ATENDIMENTO',
      'ATENDIDA',
      'NAO_COMPARECEU',
      'DESCARTADA',
    ])
    .optional(),
});

const getSummaryReport = async (req, res) => {
  const parsed = querySchema.safeParse({
    mode: req.query.mode || undefined,
    date: req.query.date || undefined,
    month: req.query.month || undefined,
    type: req.query.type || undefined,
    status: req.query.status || undefined,
  });

  if (!parsed.success) {
    return res.status(400).json({ erro: parsed.error.issues[0].message });
  }

  try {
    const report = await getPeriodReport(pool, parsed.data);
    return res.json(report);
  } catch (error) {
    if (error instanceof DomainError) {
      return res.status(error.status).json({ erro: error.message, code: error.code });
    }
    console.error('Erro ao gerar relatório:', error);
    return res.status(500).json({ erro: 'Erro interno ao gerar relatório.' });
  }
};

module.exports = {
  getSummaryReport,
};
