const path = require('node:path');
const mysql = require('mysql2/promise');
require('dotenv').config();

const { createSqlitePool } = require('./sqliteAdapter');

const client = (process.env.DB_CLIENT || (process.env.DB_HOST ? 'mysql' : 'sqlite')).toLowerCase();

let pool;

if (client === 'mysql') {
  pool = mysql.createPool({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'nassautickets',
    timezone: process.env.DB_TIMEZONE || '-03:00',
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
  });
  pool.client = 'mysql';
} else {
  const sqliteFile =
    process.env.SQLITE_PATH ||
    path.join(__dirname, '..', '..', 'database', 'nassautickets.db');
  pool = createSqlitePool(sqliteFile);
}

module.exports = pool;
