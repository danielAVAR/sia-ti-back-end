import {
  ErrorBaseIA,
  ErrorBaseVectorial,
  ErrorServicioEmbeddings,
  ErrorSolicitudInvalida,
  ErrorTiempoAgotadoN8n,
} from '../utils/ai.errors.js';

export class ClienteN8n {
  #urlBase;
  #secretoWebhook;
  #tiempoEsperaMs;

  constructor({ n8nWebhookUrl, n8nWebhookSecret, n8nTimeoutMs }) {
    this.#urlBase = this.#normalizarUrlProduccion(n8nWebhookUrl);
    this.#secretoWebhook = n8nWebhookSecret;
    this.#tiempoEsperaMs = n8nTimeoutMs;
  }

  async indexarArticulo(articulo) {
    return this.#enviarPeticion('/index-article', articulo);
  }

  async buscarSemanticamente(payload) {
    return this.#enviarPeticion('/semantic-search', payload);
  }

  async solicitarAsistenciaRag(payload) {
    return this.#enviarPeticion('/rag-assist', payload);
  }

  #normalizarUrlProduccion(url) {
    const limpia = (url || '').trim().replace(/\/+$/, '');
    if (!limpia) return '';
    if (limpia.includes('/webhook-test')) {
      throw new ErrorBaseIA('N8N_WEBHOOK_URL no debe usar /webhook-test/, use /webhook/', {
        statusCode: 500,
        code: 'INVALID_WEBHOOK_CONFIG',
      });
    }
    return limpia.endsWith('/webhook') ? limpia : `${limpia}/webhook`;
  }

  async #enviarPeticion(ruta, cuerpo) {
    if (!this.#urlBase) {
      throw new ErrorBaseIA('N8N_WEBHOOK_URL no esta configurada', {
        statusCode: 500,
        code: 'INTERNAL_ERROR',
      });
    }
    if (!this.#secretoWebhook) {
      throw new ErrorBaseIA('N8N_WEBHOOK_SECRET no esta configurada', {
        statusCode: 500,
        code: 'INTERNAL_ERROR',
      });
    }

    const controlador = new AbortController();
    const temporizador = setTimeout(() => controlador.abort(), this.#tiempoEsperaMs);

    try {
      const respuesta = await fetch(`${this.#urlBase}${ruta}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Webhook-Secret': this.#secretoWebhook,
        },
        body: JSON.stringify(cuerpo),
        signal: controlador.signal,
      });

      const datos = await this.#leerJsonSeguro(respuesta);

      if (!respuesta.ok) {
        this.#lanzarErrorDesdeRespuesta(respuesta.status, datos);
      }

      return datos;
    } catch (error) {
      if (error.name === 'AbortError') {
        throw new ErrorTiempoAgotadoN8n();
      }
      if (error instanceof ErrorBaseIA) {
        throw error;
      }
      throw new ErrorBaseIA('Error de conexion con el servicio n8n', {
        statusCode: 502,
        code: 'N8N_UNAVAILABLE',
      });
    } finally {
      clearTimeout(temporizador);
    }
  }

  async #leerJsonSeguro(respuesta) {
    try {
      return await respuesta.json();
    } catch {
      return {};
    }
  }

  #lanzarErrorDesdeRespuesta(status, datos) {
    const mensaje = datos?.message || 'Error inesperado desde n8n';
    const codigo = datos?.code;

    if (status === 400 || codigo === 'INVALID_REQUEST') {
      throw new ErrorSolicitudInvalida(mensaje);
    }
    if (status === 503 || codigo === 'VECTOR_DB_UNAVAILABLE') {
      throw new ErrorBaseVectorial(mensaje);
    }
    if (status === 502 || codigo === 'EMBEDDING_FAILED' || codigo === 'GENERATION_FAILED') {
      throw new ErrorServicioEmbeddings(mensaje, codigo || 'EMBEDDING_FAILED');
    }
    throw new ErrorBaseIA(mensaje, { statusCode: status || 500, code: codigo || 'INTERNAL_ERROR' });
  }
}
