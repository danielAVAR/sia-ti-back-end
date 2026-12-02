import mysql from 'mysql2/promise';
import { env } from './env.js';

// Pool unico de conexiones. Todas las consultas usan placeholders (?) para
// evitar inyeccion SQL: nunca concatenar valores del usuario en el SQL.
const db = mysql.createPool({
  host: env.db.host,
  port: env.db.port,
  database: env.db.name,
  user: env.db.user,
  password: env.db.password,
  waitForConnections: true,
  connectionLimit: env.db.connectionLimit,
  decimalNumbers: true,
  // Fechas DATETIME como texto 'YYYY-MM-DD HH:MM:SS' para no desplazarlas por zona horaria
  dateStrings: true,
  ssl: env.db.ca ? { ca: env.db.ca } : undefined,
});

export default db;
