import db from '../config/db.js';
import { configuracionIA } from '../config/ai.config.js';
import { ClienteN8n } from '../integrations/n8n.client.js';
import * as history from './history.service.js';
import { ErrorSolicitudInvalida } from '../utils/ai.errors.js';
import { LIMITES_IA } from '../utils/constantes.js';

const { TOP_K_MINIMO, TOP_K_MAXIMO } = LIMITES_IA;
const MENSAJE_SIN_INFORMACION = 'No se encontro informacion suficiente en la base de conocimiento.';

function validarSolicitudConsulta(cuerpo, configuracion) {
  const query = typeof cuerpo?.query === 'string' ? cuerpo.query.trim() : '';
  if (!query) {
    throw new ErrorSolicitudInvalida('La descripcion o consulta no puede estar vacia');
  }

  const topK = cuerpo?.topK !== undefined ? Number(cuerpo.topK) : configuracion.topK;
  if (!Number.isInteger(topK) || topK < TOP_K_MINIMO || topK > TOP_K_MAXIMO) {
    throw new ErrorSolicitudInvalida(`topK debe ser un entero entre ${TOP_K_MINIMO} y ${TOP_K_MAXIMO}`);
  }

  const threshold = cuerpo?.threshold !== undefined ? Number(cuerpo.threshold) : configuracion.similarityThreshold;
  if (Number.isNaN(threshold) || threshold < 0 || threshold > 1) {
    throw new ErrorSolicitudInvalida('threshold debe ser un numero entre 0 y 1');
  }

  return { query, topK, threshold };
}

function esArticuloElegible(fila) {
  const tieneActivo = fila.activo !== undefined || fila.is_active !== undefined;
  const activo = tieneActivo ? Boolean(fila.activo ?? fila.is_active) : fila.estado === 'PUBLICADO';
  const tieneVerificado = fila.verificado !== undefined || fila.is_verified !== undefined;
  const verificado = tieneVerificado ? Boolean(fila.verificado ?? fila.is_verified) : fila.estado === 'PUBLICADO';
  return activo && verificado;
}

export class ServicioAsistenciaIA {
  #clienteN8n;
  #db;
  #configuracion;

  constructor({ clienteN8n, baseDatos, configuracion }) {
    this.#clienteN8n = clienteN8n;
    this.#db = baseDatos;
    this.#configuracion = configuracion;
  }

  async buscarSemanticamente(cuerpo) {
    const payload = validarSolicitudConsulta(cuerpo, this.#configuracion);
    const respuesta = await this.#clienteN8n.buscarSemanticamente(payload);

    if (respuesta.status === 'no_results' || !Array.isArray(respuesta.results) || respuesta.results.length === 0) {
      return { status: 'no_results', results: [] };
    }

    const resultadosValidos = await this.#filtrarFuentesEnMySQL(respuesta.results);
    if (resultadosValidos.length === 0) {
      return { status: 'no_results', results: [] };
    }

    return { status: 'ok', results: resultadosValidos };
  }

  async asistirIncidente(parametroIncidenteId, cuerpo) {
    const incidenteId = Number(parametroIncidenteId);
    if (!Number.isInteger(incidenteId) || incidenteId <= 0) {
      throw new ErrorSolicitudInvalida('El identificador del incidente debe ser un entero positivo');
    }

    const payload = validarSolicitudConsulta(cuerpo, this.#configuracion);
    const consulta = await history.registerConsulta(incidenteId, payload.query);

    try {
      const respuestaN8n = await this.#clienteN8n.solicitarAsistenciaRag(payload);

      if (respuestaN8n.status === 'no_results' || !Array.isArray(respuestaN8n.sources) || respuestaN8n.sources.length === 0) {
        await history.completeConsulta(consulta.id, { respuesta: null, fuentes: [] });
        return this.#construirSinResultados(consulta.id);
      }

      const fuentesValidas = await this.#filtrarFuentesEnMySQL(respuestaN8n.sources);
      if (fuentesValidas.length === 0) {
        await history.completeConsulta(consulta.id, { respuesta: null, fuentes: [] });
        return this.#construirSinResultados(consulta.id);
      }

      const answer = respuestaN8n.answer || '';
      const steps = Array.isArray(respuestaN8n.steps) ? respuestaN8n.steps : [];
      const consultaFinal = await history.completeConsulta(consulta.id, {
        respuesta: JSON.stringify({ answer, steps }),
        fuentes: fuentesValidas.map((f) => ({
          articulo_id: f.articleId,
          similitud: f.similarity,
        })),
      });

      return {
        status: 'ok',
        consultaId: consulta.id,
        respuestaId: consultaFinal?.respuesta?.id || null,
        estado: consultaFinal?.estado || 'RESPONDIDA',
        answer,
        steps,
        sources: fuentesValidas,
      };
    } catch (error) {
      await history.failConsulta(consulta.id, error);
      throw error;
    }
  }

  async #filtrarFuentesEnMySQL(fuentes) {
    const ids = fuentes.map((f) => Number(f.articleId)).filter((id) => Number.isInteger(id) && id > 0);
    if (ids.length === 0) return [];

    const marcadores = ids.map(() => '?').join(', ');
    const [filas] = await this.#db.execute(
      `SELECT * FROM articulo_conocimiento WHERE id IN (${marcadores})`,
      ids
    );
    const mapaValidos = new Map(
      filas.filter(esArticuloElegible).map((fila) => [Number(fila.id), fila])
    );

    return fuentes
      .filter((f) => mapaValidos.has(Number(f.articleId)))
      .map((f) => {
        const fila = mapaValidos.get(Number(f.articleId));
        return {
          articleId: Number(f.articleId),
          title: fila.titulo || f.title || '',
          ...(f.category ? { category: f.category } : {}),
          similarity: Number(f.similarity || 0),
        };
      });
  }

  #construirSinResultados(consultaId) {
    return {
      status: 'no_results',
      consultaId,
      estado: 'SIN_RESULTADOS',
      answer: null,
      steps: [],
      sources: [],
      message: MENSAJE_SIN_INFORMACION,
    };
  }
}

export const servicioAsistenciaIA = new ServicioAsistenciaIA({
  clienteN8n: new ClienteN8n(configuracionIA),
  baseDatos: db,
  configuracion: configuracionIA,
});
