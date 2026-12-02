import { AppError } from '../utils/errors.js';

export class ErrorIntegracionN8n extends AppError {
  constructor(
    mensaje = 'Error en la integracion con el servicio n8n',
    { status = 500, code = 'INTERNAL_ERROR', details } = {}
  ) {
    super(status, mensaje, { code, details });
  }
}

export class ErrorSolicitudInvalidaN8n extends ErrorIntegracionN8n {
  constructor(mensaje = 'La solicitud enviada a n8n no cumple el contrato', details) {
    super(mensaje, { status: 400, code: 'INVALID_REQUEST', details });
  }
}

export class ErrorServicioEmbeddings extends ErrorIntegracionN8n {
  constructor(mensaje = 'Fallo en el servicio de embeddings de Gemini', details) {
    super(mensaje, { status: 502, code: 'EMBEDDING_FAILED', details });
  }
}

export class ErrorGeneracionRespuesta extends ErrorIntegracionN8n {
  constructor(mensaje = 'Fallo en la generacion de respuesta con Gemini', details) {
    super(mensaje, { status: 502, code: 'GENERATION_FAILED', details });
  }
}

export class ErrorBaseVectorial extends ErrorIntegracionN8n {
  constructor(mensaje = 'La base de datos vectorial Qdrant no esta disponible', details) {
    super(mensaje, { status: 503, code: 'VECTOR_DB_UNAVAILABLE', details });
  }
}

export class ErrorTiempoAgotadoN8n extends ErrorIntegracionN8n {
  constructor(mensaje = 'El servicio n8n excedio el tiempo de espera', details) {
    super(mensaje, { status: 504, code: 'N8N_TIMEOUT', details });
  }
}

// n8n no esta accesible: conexion rechazada, DNS, red caida. Se distingue del
// timeout porque la causa y la accion correctiva son distintas.
export class ErrorConexionN8n extends ErrorIntegracionN8n {
  constructor(mensaje = 'No fue posible conectar con el servicio n8n', details) {
    super(mensaje, { status: 502, code: 'N8N_UNAVAILABLE', details });
  }
}

export class ErrorRespuestaInvalidaN8n extends ErrorIntegracionN8n {
  constructor(mensaje = 'La respuesta recibida de n8n no cumple el contrato esperado', details) {
    super(mensaje, { status: 502, code: 'INVALID_N8N_RESPONSE', details });
  }
}
