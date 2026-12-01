// DTOs de validacion del modulo de incidentes (RF01)
import { PRIORIDADES, LISTA_ESTADOS_INCIDENTE, LIMITES_TEXTO } from '../utils/constantes.js';
import { idParam, optionalId, incidentFiltersQuery, paginationQuery } from './common.dto.js';

const textoObligatorio = (label, max) => ({
  in: ['body'],
  exists: { options: { values: 'null' }, errorMessage: `${label} es obligatorio`, bail: true },
  isString: { errorMessage: `${label} debe ser texto`, bail: true },
  trim: true,
  notEmpty: { errorMessage: `${label} no puede estar vacio`, bail: true },
  ...(max ? { isLength: { options: { max }, errorMessage: `${label} admite maximo ${max} caracteres` } } : {}),
});

const idObligatorio = (label) => ({
  in: ['body'],
  exists: { options: { values: 'null' }, errorMessage: `${label} es obligatorio`, bail: true },
  isInt: { options: { min: 1 }, errorMessage: `${label} debe ser un entero positivo` },
  toInt: true,
});

// POST /api/incidents
export const createIncidentDto = {
  titulo: textoObligatorio('El titulo', LIMITES_TEXTO.TITULO_INCIDENTE),
  descripcion: textoObligatorio('La descripcion', 20000),
  categoria_id: idObligatorio('categoria_id'),
  usuario_id: idObligatorio('usuario_id'),
  prioridad: {
    in: ['body'],
    optional: true,
    customSanitizer: { options: (v) => (typeof v === 'string' ? v.trim().toUpperCase() : v) },
    isIn: { options: [PRIORIDADES], errorMessage: `prioridad debe ser uno de: ${PRIORIDADES.join(', ')}` },
  },
};

// GET /api/incidents
export const listIncidentsDto = {
  ...incidentFiltersQuery,
  ...paginationQuery,
  usuario_id: { in: ['query'], ...optionalId('usuario_id') },
  q: {
    in: ['query'],
    optional: true,
    isString: true,
    trim: true,
    isLength: { options: { min: 1, max: 100 }, errorMessage: 'q debe tener entre 1 y 100 caracteres' },
  },
  orden: {
    in: ['query'],
    optional: true,
    isIn: {
      options: [['recientes', 'antiguos', 'prioridad']],
      errorMessage: 'orden debe ser: recientes, antiguos o prioridad',
    },
  },
};

// GET /api/incidents/:id
export const incidentIdDto = idParam('id', 'El id del incidente');

// PATCH /api/incidents/:id/estado
export const updateEstadoDto = {
  ...idParam('id', 'El id del incidente'),
  estado: {
    in: ['body'],
    exists: { options: { values: 'null' }, errorMessage: 'estado es obligatorio', bail: true },
    isString: { errorMessage: 'estado debe ser texto', bail: true },
    customSanitizer: { options: (v) => v.trim().toUpperCase() },
    isIn: {
      options: [LISTA_ESTADOS_INCIDENTE],
      errorMessage: `estado debe ser uno de: ${LISTA_ESTADOS_INCIDENTE.join(', ')}`,
    },
  },
};
