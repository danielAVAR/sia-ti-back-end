// Errores de aplicacion con codigo HTTP. Los servicios lanzan estos errores y
// el middleware errorHandler los convierte en respuestas JSON uniformes.

export class AppError extends Error {
  constructor(status, message, { code, details } = {}) {
    super(message);
    this.name = this.constructor.name;
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export class BadRequestError extends AppError {
  constructor(message = 'Solicitud invalida', options) {
    super(400, message, { code: 'BAD_REQUEST', ...options });
  }
}

export class ValidationError extends AppError {
  constructor(details, message = 'Los datos enviados no son validos') {
    super(400, message, { code: 'VALIDATION_ERROR', details });
  }
}

export class NotFoundError extends AppError {
  constructor(message = 'Recurso no encontrado', options) {
    super(404, message, { code: 'NOT_FOUND', ...options });
  }
}

export class ConflictError extends AppError {
  constructor(message = 'Conflicto con el estado actual del recurso', options) {
    super(409, message, { code: 'CONFLICT', ...options });
  }
}

// Fallo de un servicio externo (n8n / embeddings / Gemini)
export class ServiceUnavailableError extends AppError {
  constructor(message = 'Servicio externo no disponible', options) {
    super(503, message, { code: 'SERVICE_UNAVAILABLE', ...options });
  }
}
