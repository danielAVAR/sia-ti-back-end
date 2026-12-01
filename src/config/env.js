// Punto unico de lectura de variables de entorno.
// El resto del codigo importa `env` en lugar de leer process.env directamente.
import 'dotenv/config';

function required(name) {
  const value = process.env[name];
  if (value === undefined || value === '') {
    throw new Error(`La variable de entorno ${name} no esta definida (revisar .env)`);
  }
  return value;
}

function toNumber(name, fallback) {
  const raw = process.env[name];
  if (raw === undefined || raw === '') return fallback;
  const value = Number(raw);
  if (Number.isNaN(value)) {
    throw new Error(`La variable de entorno ${name} debe ser numerica (valor actual: "${raw}")`);
  }
  return value;
}

function toList(name) {
  return (process.env[name] || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

const nodeEnv = process.env.NODE_ENV || 'development';

export const env = Object.freeze({
  nodeEnv,
  isProduction: nodeEnv === 'production',
  port: toNumber('PORT', toNumber('APP_PORT', 3000)),

  db: Object.freeze({
    host: process.env.DB_HOST || '127.0.0.1',
    port: toNumber('DB_PORT', 3306),
    name: process.env.DB_NAME || 'sai_ti',
    user: required('DB_USER'),
    password: process.env.DB_PASSWORD || '',
    connectionLimit: toNumber('DB_CONNECTION_LIMIT', 10),
    ca: process.env.DB_CA ? process.env.DB_CA.replace(/\\n/g, '\n') : undefined,
  }),

  // Origenes permitidos para CORS (separados por coma). Vacio en desarrollo = localhost.
  frontendUrls: toList('FRONTEND_URL'),

  rateLimit: Object.freeze({
    windowMs: toNumber('RATE_LIMIT_WINDOW_MS', 15 * 60 * 1000),
    max: toNumber('RATE_LIMIT_MAX', 300),
  }),
});

export default env;
