// Fragmentos reutilizables de esquemas express-validator.
import { PAGINACION, PRIORIDADES, LISTA_ESTADOS_INCIDENTE } from '../utils/constantes.js';

const FECHA = /^\d{4}-\d{2}-\d{2}$/;

export const idParam = (name = 'id', label = 'El id') => ({
  [name]: {
    in: ['params'],
    isInt: { options: { min: 1 }, errorMessage: `${label} debe ser un entero positivo` },
    toInt: true,
  },
});

export const optionalId = (label) => ({
  optional: true,
  isInt: { options: { min: 1 }, errorMessage: `${label} debe ser un entero positivo` },
  toInt: true,
});

export const optionalEnum = (values, label) => ({
  optional: true,
  customSanitizer: { options: (v) => (typeof v === 'string' ? v.trim().toUpperCase() : v) },
  isIn: { options: [values], errorMessage: `${label} debe ser uno de: ${values.join(', ')}` },
});

export const optionalFecha = (label) => ({
  optional: true,
  matches: { options: FECHA, errorMessage: `${label} debe tener formato YYYY-MM-DD`, bail: true },
  isISO8601: { options: { strict: true }, errorMessage: `${label} no es una fecha valida` },
});

// Rango de fechas: fecha_hasta no puede ser anterior a fecha_desde
export const fechaHastaDespuesDeDesde = {
  custom: {
    options: (value, { req }) => {
      const desde = req.query.fecha_desde;
      if (desde && value && value < desde) {
        throw new Error('fecha_hasta no puede ser anterior a fecha_desde');
      }
      return true;
    },
  },
};

// Filtros compartidos por /api/incidents y /api/analytics (dashboard RF07)
export const incidentFiltersQuery = {
  categoria_id: { in: ['query'], ...optionalId('categoria_id') },
  prioridad: { in: ['query'], ...optionalEnum(PRIORIDADES, 'prioridad') },
  estado: { in: ['query'], ...optionalEnum(LISTA_ESTADOS_INCIDENTE, 'estado') },
  fecha_desde: { in: ['query'], ...optionalFecha('fecha_desde') },
  fecha_hasta: { in: ['query'], ...optionalFecha('fecha_hasta'), ...fechaHastaDespuesDeDesde },
};

export const paginationQuery = {
  page: {
    in: ['query'],
    optional: true,
    isInt: { options: { min: 1 }, errorMessage: 'page debe ser un entero >= 1' },
    toInt: true,
  },
  limit: {
    in: ['query'],
    optional: true,
    isInt: {
      options: { min: 1, max: PAGINACION.LIMITE_MAXIMO },
      errorMessage: `limit debe estar entre 1 y ${PAGINACION.LIMITE_MAXIMO}`,
    },
    toInt: true,
  },
};
