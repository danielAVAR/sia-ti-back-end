import configuracionIA from '../config/ai.config.js';
import {
  ErrorBaseVectorial,
  ErrorConexionN8n,
  ErrorGeneracionRespuesta,
  ErrorIntegracionN8n,
  ErrorRespuestaInvalidaN8n,
  ErrorServicioEmbeddings,
  ErrorSolicitudInvalidaN8n,
  ErrorTiempoAgotadoN8n,
} from './n8n.errors.js';

const ESTADOS_ARTICULO_VALIDOS = new Set(['active', 'inactive']);
const ESTADOS_RESPUESTA_INDEXACION = new Set(['indexed', 'unchanged', 'removed']);
const ESTADOS_RESPUESTA_CONSULTA = new Set(['ok', 'no_results']);
const TOP_K_MINIMO = 3;
const TOP_K_MAXIMO = 5;

export class ClienteN8n {
  #urlBase;
  #secreto;
  #tiempoEsperaMs;
  #fetchImpl;

  constructor({ urlBase, secreto, tiempoEsperaMs, fetchImpl = fetch }) {
    this.#urlBase = String(urlBase || '').trim().replace(/\/+$/, '');
    this.#secreto = secreto || '';
    this.#tiempoEsperaMs = Number(tiempoEsperaMs);
    this.#fetchImpl = fetchImpl;
  }

  async indexarArticulo(articulo) {
    this.#validarPrecondicionesArticulo(articulo);
    return this.#enviar('/index-article', articulo, ESTADOS_RESPUESTA_INDEXACION);
  }

  async buscarSemantico({ query, topK, threshold }) {
    const cuerpo = this.#validarPrecondicionesConsulta({ query, topK, threshold });
    return this.#enviar('/semantic-search', cuerpo, ESTADOS_RESPUESTA_CONSULTA);
  }

  async consultarAsistenteRag({ query, topK, threshold }) {
    const cuerpo = this.#validarPrecondicionesConsulta({ query, topK, threshold });
    return this.#enviar('/rag-assist', cuerpo, ESTADOS_RESPUESTA_CONSULTA);
  }

  #validarPrecondicionesArticulo(articulo) {
    if (!articulo || typeof articulo !== 'object') {
      throw new ErrorSolicitudInvalidaN8n('El cuerpo del articulo es obligatorio');
    }
    if (!ESTADOS_ARTICULO_VALIDOS.has(articulo.status)) {
      throw new ErrorSolicitudInvalidaN8n('El campo status del articulo debe ser "active" o "inactive"');
    }
  }

  #validarPrecondicionesConsulta({ query, topK, threshold }) {
    if (typeof query !== 'string' || query.trim().length === 0) {
      throw new ErrorSolicitudInvalidaN8n('El campo query no puede estar vacio ni contener solo espacios');
    }
    if (!Number.isInteger(topK) || topK < TOP_K_MINIMO || topK > TOP_K_MAXIMO) {
      throw new ErrorSolicitudInvalidaN8n(`El campo topK debe ser un entero entre ${TOP_K_MINIMO} y ${TOP_K_MAXIMO}`);
    }
    if (typeof threshold !== 'number' || !Number.isFinite(threshold) || threshold < 0 || threshold > 1) {
      throw new ErrorSolicitudInvalidaN8n('El campo threshold debe ser un numero entre 0 y 1');
    }
    return { query: query.trim(), topK, threshold };
  }

  async #enviar(ruta, cuerpo, estadosValidos) {
    const controlador = new AbortController();
    const temporizador = setTimeout(() => controlador.abort(), this.#tiempoEsperaMs);

    let respuesta;
    try {
      respuesta = await this.#fetchImpl(`${this.#urlBase}${ruta}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Webhook-Secret': this.#secreto,
        },
        body: JSON.stringify(cuerpo),
        signal: controlador.signal,
      });
    } catch (error) {
      // Solo es timeout si lo abortamos nosotros al vencer el temporizador.
      // Conexion rechazada, DNS o red caida son otra cosa: N8N_UNAVAILABLE.
      if (controlador.signal.aborted || error?.name === 'AbortError' || error?.name === 'TimeoutError') {
        throw new ErrorTiempoAgotadoN8n();
      }
      throw new ErrorConexionN8n();
    } finally {
      clearTimeout(temporizador);
    }

    const datos = await this.#leerJson(respuesta);

    if (!respuesta.ok || datos.status === 'error') {
      throw this.#mapearErrorHttp(respuesta.status, datos);
    }

    if (!estadosValidos.has(datos.status)) {
      throw new ErrorRespuestaInvalidaN8n(`Estado inesperado recibido desde n8n: "${String(datos.status)}"`);
    }

    return datos;
  }

  async #leerJson(respuesta) {
    try {
      const datos = await respuesta.json();
      if (!datos || typeof datos !== 'object' || Array.isArray(datos)) {
        throw new Error('JSON no es un objeto');
      }
      return datos;
    } catch {
      throw new ErrorRespuestaInvalidaN8n('La respuesta de n8n no es un JSON valido');
    }
  }

  #mapearErrorHttp(status, datos) {
    const mensaje = typeof datos?.message === 'string' && datos.message.trim()
      ? datos.message.trim()
      : 'Error en la comunicacion con n8n';
    const codigo = datos?.code;

    if (status === 400 || codigo === 'INVALID_REQUEST') {
      return new ErrorSolicitudInvalidaN8n(mensaje);
    }
    if (codigo === 'EMBEDDING_FAILED') {
      return new ErrorServicioEmbeddings(mensaje);
    }
    if (codigo === 'GENERATION_FAILED') {
      return new ErrorGeneracionRespuesta(mensaje);
    }
    if (status === 503 || codigo === 'VECTOR_DB_UNAVAILABLE') {
      return new ErrorBaseVectorial(mensaje);
    }
    if (status === 502) {
      return new ErrorServicioEmbeddings(mensaje);
    }
    return new ErrorIntegracionN8n(mensaje, {
      status: status >= 400 ? status : 500,
      code: codigo || 'INTERNAL_ERROR',
    });
  }
}

export function crearClienteN8n(config = configuracionIA) {
  return new ClienteN8n(config);
}
