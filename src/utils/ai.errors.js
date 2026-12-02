export class ErrorBaseIA extends Error {
  constructor(mensaje, { statusCode = 500, code = 'INTERNAL_ERROR' } = {}) {
    super(mensaje);
    this.name = this.constructor.name;
    this.statusCode = statusCode;
    this.status = statusCode;
    this.code = code;
  }
}

export class ErrorSolicitudInvalida extends ErrorBaseIA {
  constructor(mensaje = 'La solicitud contiene campos invalidos o vacios') {
    super(mensaje, { statusCode: 400, code: 'INVALID_REQUEST' });
  }
}

export class ErrorTiempoAgotadoN8n extends ErrorBaseIA {
  constructor(mensaje = 'El servicio de automatizacion n8n excedio el tiempo de espera') {
    super(mensaje, { statusCode: 504, code: 'N8N_TIMEOUT' });
  }
}

export class ErrorServicioEmbeddings extends ErrorBaseIA {
  constructor(mensaje = 'Error al generar embeddings o respuesta con Gemini', code = 'EMBEDDING_FAILED') {
    super(mensaje, { statusCode: 502, code });
  }
}

export class ErrorBaseVectorial extends ErrorBaseIA {
  constructor(mensaje = 'La base de datos vectorial Qdrant no esta disponible') {
    super(mensaje, { statusCode: 503, code: 'VECTOR_DB_UNAVAILABLE' });
  }
}
