import { validarIncidenteId, validarSolicitudBusqueda } from '../dtos/assist.dto.js';
import { ESTADOS_CONSULTA } from '../repositories/consultaIa.repository.js';

const MENSAJE_SIN_INFORMACION = 'No se encontro informacion suficiente en la base de conocimiento.';

export class ServicioRag {
  #clienteN8n;
  #repositorio;
  #configuracion;

  constructor({ clienteN8n, repositorio, configuracion }) {
    this.#clienteN8n = clienteN8n;
    this.#repositorio = repositorio;
    this.#configuracion = configuracion;
  }

  async asistirIncidente(parametroIncidenteId, cuerpoSolicitud) {
    const incidenteId = validarIncidenteId(parametroIncidenteId);
    const payload = validarSolicitudBusqueda(cuerpoSolicitud, this.#configuracion);

    const consultaId = await this.#repositorio.crearConsulta({
      incidenteId,
      pregunta: payload.query,
      estado: ESTADOS_CONSULTA.PENDIENTE,
    });

    try {
      const respuestaN8n = await this.#clienteN8n.solicitarAsistenciaRag(payload);

      if (respuestaN8n.status === 'no_results' || !Array.isArray(respuestaN8n.sources) || respuestaN8n.sources.length === 0) {
        await this.#repositorio.actualizarEstadoConsulta(consultaId, ESTADOS_CONSULTA.SIN_RESULTADOS);
        return this.#construirRespuestaSinResultados(consultaId);
      }

      const fuentesValidas = await this.#filtrarFuentesValidasEnMySQL(respuestaN8n.sources);
      if (fuentesValidas.length === 0) {
        await this.#repositorio.actualizarEstadoConsulta(consultaId, ESTADOS_CONSULTA.SIN_RESULTADOS);
        return this.#construirRespuestaSinResultados(consultaId);
      }

      const textoRespuesta = JSON.stringify({
        answer: respuestaN8n.answer || '',
        steps: Array.isArray(respuestaN8n.steps) ? respuestaN8n.steps : [],
      });

      const respuestaId = await this.#repositorio.guardarRespuesta({
        consultaId,
        respuesta: textoRespuesta,
      });

      await this.#repositorio.guardarFuentes(respuestaId, fuentesValidas);
      await this.#repositorio.actualizarEstadoConsulta(consultaId, ESTADOS_CONSULTA.RESPONDIDA);

      return {
        status: 'ok',
        consultaId,
        respuestaId,
        estado: ESTADOS_CONSULTA.RESPONDIDA,
        answer: respuestaN8n.answer || '',
        steps: Array.isArray(respuestaN8n.steps) ? respuestaN8n.steps : [],
        sources: fuentesValidas,
      };
    } catch (error) {
      await this.#repositorio.actualizarEstadoConsulta(consultaId, ESTADOS_CONSULTA.ERROR);
      throw error;
    }
  }

  async obtenerHistorial(parametroIncidenteId) {
    const incidenteId = validarIncidenteId(parametroIncidenteId);
    return this.#repositorio.obtenerHistorialPorIncidente(incidenteId);
  }

  async #filtrarFuentesValidasEnMySQL(fuentes) {
    const ids = fuentes.map((f) => Number(f.articleId)).filter((id) => Number.isInteger(id) && id > 0);
    if (ids.length === 0) return [];

    const articulosValidos = await this.#repositorio.obtenerArticulosValidosPorIds(ids);
    const mapaValidos = new Map(articulosValidos.map((a) => [Number(a.id), a.titulo]));

    return fuentes
      .filter((f) => mapaValidos.has(Number(f.articleId)))
      .map((f) => ({
        articleId: Number(f.articleId),
        title: mapaValidos.get(Number(f.articleId)) || f.title || '',
        similarity: Number(f.similarity || 0),
      }));
  }

  #construirRespuestaSinResultados(consultaId) {
    return {
      status: 'no_results',
      consultaId,
      estado: ESTADOS_CONSULTA.SIN_RESULTADOS,
      answer: null,
      steps: [],
      sources: [],
      message: MENSAJE_SIN_INFORMACION,
    };
  }
}
