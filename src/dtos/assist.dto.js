import { ErrorSolicitudInvalida } from '../utils/ai.errors.js';

const TOP_K_MINIMO = 3;
const TOP_K_MAXIMO = 5;

export function validarSolicitudBusqueda(cuerpo, configuracion) {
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

export function validarIncidenteId(parametroId) {
  const incidenteId = Number(parametroId);
  if (!Number.isInteger(incidenteId) || incidenteId <= 0) {
    throw new ErrorSolicitudInvalida('El identificador del incidente debe ser un entero positivo');
  }
  return incidenteId;
}
