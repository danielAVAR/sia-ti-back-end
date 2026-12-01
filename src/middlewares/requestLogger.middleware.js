import { env } from '../config/env.js';

// Log de cada peticion: metodo, ruta, estado y duracion.
// Se desactiva con NODE_ENV=test para no ensuciar la salida de las pruebas.
export function requestLogger(req, res, next) {
  if (env.nodeEnv === 'test') return next();

  const start = process.hrtime.bigint();
  res.on('finish', () => {
    const ms = Number(process.hrtime.bigint() - start) / 1e6;
    const line = `[${new Date().toISOString()}] ${req.method} ${req.originalUrl} ${res.statusCode} ${ms.toFixed(1)}ms`;
    if (res.statusCode >= 500) console.error(line);
    else if (res.statusCode >= 400) console.warn(line);
    else console.log(line);
  });
  next();
}

export default requestLogger;
