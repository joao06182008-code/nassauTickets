const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
require('dotenv').config();

const pool = require('./config/db');
const ticketRoutes = require('./routes/ticketRoutes');
const authRoutes = require('./routes/authRoutes');
const deskRoutes = require('./routes/deskRoutes');
const adminRoutes = require('./routes/adminRoutes');
const reportRoutes = require('./routes/reportRoutes');

const app = express();
const PORT = process.env.PORT || 3001;

app.set('trust proxy', 1);
app.use(helmet());
app.use(cors({ origin: process.env.CORS_ORIGIN || 'http://localhost:5173' }));
app.use(express.json());

// Rota de saude para testar se a API e o banco respondem
app.get('/api/health', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT 1 + 1 AS solution');
    res.json({ status: 'ok', database: pool.client, test: rows[0].solution });
  } catch (error) {
    res.status(500).json({ status: 'erro', message: error.message });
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

app.listen(PORT, () => {
  console.log(`Servidor nassauTickets rodando na porta ${PORT}`);
});
