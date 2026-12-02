// DTOs del historial de consultas IA (RF08), de la asistencia RAG (RF04, RF05)
// y de la indexacion de articulos en n8n.
import {
  LISTA_ESTADOS_CONSULTA,
  LIMITES_TEXTO,
  LIMITES_IA,
  ESTADOS_WEBHOOK_ARTICULO,
} from '../utils/constantes.js';
import { idParam, optionalEnum } from './common.dto.js';

// GET /api/incidents/:id/assists?estado=
export const incidentAssistsDto = {
  ...idParam('id', 'El id del incidente'),
  estado: { in: ['query'], ...optionalEnum(LISTA_ESTADOS_CONSULTA, 'estado') },
};

// GET /api/assists/:id
export const assistIdDto = idParam('id', 'El id de la consulta');

// Campos comunes del cuerpo de una consulta a la IA.
// topK y threshold son opcionales: si no llegan, el servicio usa los valores
// de ai.config.js (TOP_K y SIMILARITY_THRESHOLD).
const consultaIaBody = {
  query: {
    in: ['body'],
    exists: { options: { values: 'null' }, errorMessage: 'query es obligatorio', bail: true },
    isString: { errorMessage: 'query debe ser texto', bail: true },
    trim: true,
    notEmpty: { errorMessage: 'La descripcion o consulta no puede estar vacia', bail: true },
    isLength: {
      options: { min: LIMITES_TEXTO.PREGUNTA_MIN, max: LIMITES_IA.QUERY_MAX },
      errorMessage: `query admite maximo ${LIMITES_IA.QUERY_MAX} caracteres`,
    },
  },
  topK: {
    in: ['body'],
    optional: true,
    isInt: {
      options: { min: LIMITES_IA.TOP_K_MINIMO, max: LIMITES_IA.TOP_K_MAXIMO },
      errorMessage: `topK debe ser un entero entre ${LIMITES_IA.TOP_K_MINIMO} y ${LIMITES_IA.TOP_K_MAXIMO}`,
    },
    toInt: true,
  },
  threshold: {
    in: ['body'],
    optional: true,
    isFloat: {
      options: { min: LIMITES_IA.UMBRAL_MINIMO, max: LIMITES_IA.UMBRAL_MAXIMO },
      errorMessage: `threshold debe ser un numero entre ${LIMITES_IA.UMBRAL_MINIMO} y ${LIMITES_IA.UMBRAL_MAXIMO}`,
    },
    toFloat: true,
  },
};

// POST /api/incidents/:id/assist  (y el alias /assists)
export const assistIncidentDto = {
  ...idParam('id', 'El id del incidente'),
  ...consultaIaBody,
};

// POST /api/search/semantic
export const semanticSearchDto = { ...consultaIaBody };

const textoOpcional = (campo, max = 1000) => ({
  in: ['body'],
  optional: true,
  isString: { errorMessage: `${campo} debe ser texto`, bail: true },
  trim: true,
  isLength: { options: { max }, errorMessage: `${campo} admite maximo ${max} caracteres` },
});

// POST /api/knowledge/:id/index
// El cuerpo es opcional: son sobreescrituras del articulo antes de mandarlo al
// webhook. Solo se aceptan las claves que lee articleIndexing.service.js.
export const indexArticleDto = {
  ...idParam('id', 'El id del articulo'),
  title: textoOpcional('title', LIMITES_TEXTO.TITULO_INCIDENTE),
  category: textoOpcional('category', 100),
  problem: textoOpcional('problem', 20000),
  symptoms: textoOpcional('symptoms', 20000),
  cause: textoOpcional('cause', 20000),
  solution: textoOpcional('solution', 20000),
  status: {
    in: ['body'],
    optional: true,
    customSanitizer: { options: (v) => (typeof v === 'string' ? v.trim().toLowerCase() : v) },
    isIn: {
      options: [ESTADOS_WEBHOOK_ARTICULO],
      errorMessage: `status debe ser uno de: ${ESTADOS_WEBHOOK_ARTICULO.join(', ')}`,
    },
  },
  verified: {
    in: ['body'],
    optional: true,
    isBoolean: { options: { strict: false }, errorMessage: 'verified debe ser booleano' },
    toBoolean: true,
  },
};
