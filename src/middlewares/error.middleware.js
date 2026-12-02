import { env } from '../config/env.js';
import { AppError } from '../utils/errors.js';

// Errores de mysql2 que se deben al dato enviado y no a un fallo del servidor
const MYSQL_ERRORS = {
  ER_NO_REFERENCED_ROW_2: { status: 400, code: 'INVALID_REFERENCE', message: 'Una referencia (categoria, usuario, incidente...) no existe' },
  ER_ROW_IS_REFERENCED_2: { status: 409, code: 'IN_USE', message: 'El registro esta siendo usado por otros datos' },
  ER_DUP_ENTRY: { status: 409, code: 'DUPLICATE', message: 'Ya existe un registro con ese valor unico' },
  ER_CHECK_CONSTRAINT_VIOLATED: { status: 400, code: 'CONSTRAINT_VIOLATION', message: 'Los datos no cumplen las restricciones de la base de datos' },
  ER_DATA_TOO_LONG: { status: 400, code: 'DATA_TOO_LONG', message: 'Un campo excede la longitud permitida' },
  ER_TRUNCATED_WRONG_VALUE_FOR_FIELD: { status: 400, code: 'INVALID_VALUE', message: 'Un campo tiene un valor no valido' },
  WARN_DATA_TRUNCATED: { status: 400, code: 'INVALID_VALUE', message: 'Un campo tiene un valor no valido' },
};

// Base de datos caida o credenciales incorrectas
const DB_UNAVAILABLE = new Set(['ECONNREFUSED', 'PROTOCOL_CONNECTION_LOST', 'ER_ACCESS_DENIED_ERROR', 'ETIMEDOUT', 'ER_CON_COUNT_ERROR']);

function normalize(error) {
  if (error instanceof AppError) {
    return { status: error.status, name: error.name, code: error.code, message: error.message, details: error.details };
  }

  // JSON mal formado (express.json / body-parser)
  if (error.type === 'entity.parse.failed') {
    return { status: 400, name: 'BadRequestError', code: 'INVALID_JSON', message: 'El cuerpo de la peticion no es un JSON valido' };
  }
  if (error.type === 'entity.too.large') {
    return { status: 413, name: 'PayloadTooLargeError', code: 'PAYLOAD_TOO_LARGE', message: 'El cuerpo de la peticion es demasiado grande' };
  }

  if (error.code && MYSQL_ERRORS[error.code]) {
    const known = MYSQL_ERRORS[error.code];
    return { status: known.status, name: 'DatabaseError', code: known.code, message: known.message };
  }
  if (error.code && DB_UNAVAILABLE.has(error.code)) {
    return { status: 503, name: 'ServiceUnavailableError', code: 'DB_UNAVAILABLE', message: 'La base de datos no esta disponible' };
  }

  const status = Number(error.status || error.statusCode) || 500;
  return {
    status,
    name: status >= 500 ? 'InternalServerError' : error.name || 'RequestError',
    code: status >= 500 ? 'INTERNAL_ERROR' : error.code,
    message: status >= 500 ? 'Ocurrio un error inesperado' : error.message,
  };
}

// Middleware centralizado de errores (4 parametros: Express lo reconoce asi)
// eslint-disable-next-line no-unused-vars
export function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);

  const info = normalize(error);

  if (info.status >= 500) {
    console.error(`[ERROR] ${req.method} ${req.originalUrl}:`, error);
  }

  const body = { error: info.name, code: info.code, message: info.message };
  if (info.details) body.details = info.details;
  // En desarrollo se adjunta el detalle tecnico de los 500 para depurar
  if (info.status >= 500 && !env.isProduction) body.debug = error.message;

  res.status(info.status).json(body);
}

export default errorHandler;
