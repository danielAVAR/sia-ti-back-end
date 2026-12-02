// Esquemas DTO para Base de Conocimiento (usa validate.middleware.js y common.dto.js)
import { idParam, optionalId } from './common.dto.js';

export function normalizeArticleBody(req, res, next) {
  const b = req.body || {};
  req.body = {
    ...b,
    titulo: b.titulo ?? b.title,
    problema: b.problema ?? b.problem,
    sintomas: b.sintomas ?? b.symptoms,
    causa: b.causa ?? b.cause,
    solucion: b.solucion ?? b.solution,
    categoria_id: b.categoria_id ?? b.category_id ?? b.categoryId,
    activo: b.activo ?? b.active,
    verificado: b.verificado ?? b.verified,
  };
  next();
}

export const articleIdDto = idParam('id', 'El id del articulo');

export const listKnowledgeDto = {
  search: {
    in: ['query'],
    optional: true,
    trim: true,
    isLength: { options: { max: 150 }, errorMessage: 'search no puede superar 150 caracteres' },
  },
  category_id: { in: ['query'], ...optionalId('category_id') },
  eligible: {
    in: ['query'],
    optional: true,
    isBoolean: { errorMessage: 'eligible debe ser booleano' },
    toBoolean: true,
  },
};

const textField = (label, min = 10, max = 4000) => ({
  in: ['body'],
  exists: { options: { checkNull: true }, errorMessage: `${label} es obligatorio` },
  isString: { errorMessage: `${label} debe ser texto` },
  trim: true,
  isLength: { options: { min, max }, errorMessage: `${label} debe tener entre ${min} y ${max} caracteres` },
});

export const upsertArticleDto = {
  titulo: textField('titulo', 5, 200),
  problema: textField('problema', 10, 4000),
  sintomas: textField('sintomas', 10, 4000),
  causa: textField('causa', 10, 4000),
  solucion: textField('solucion', 10, 4000),
  categoria_id: {
    in: ['body'],
    exists: { options: { checkNull: true }, errorMessage: 'categoria_id es obligatorio' },
    isInt: { options: { min: 1 }, errorMessage: 'categoria_id debe ser un entero positivo' },
    toInt: true,
  },
};

export const updateArticleDto = {
  ...articleIdDto,
  ...upsertArticleDto,
};

export const toggleActiveDto = {
  ...articleIdDto,
  activo: {
    in: ['body'],
    exists: { options: { checkNull: true }, errorMessage: 'activo es obligatorio' },
    isBoolean: { options: { strict: false }, errorMessage: 'activo debe ser booleano' },
    toBoolean: true,
  },
};

export const toggleVerifiedDto = {
  ...articleIdDto,
  verificado: {
    in: ['body'],
    exists: { options: { checkNull: true }, errorMessage: 'verificado es obligatorio' },
    isBoolean: { options: { strict: false }, errorMessage: 'verificado debe ser booleano' },
    toBoolean: true,
  },
};

export function toArticleDto(row) {
  const activo = Boolean(row.activo);
  const verificado = Boolean(row.verificado);
  return {
    id: row.id,
    titulo: row.titulo,
    problema: row.problema,
    sintomas: row.sintomas ?? '',
    causa: row.causa ?? '',
    solucion: row.solucion,
    categoria_id: row.categoria_id ?? null,
    categoria: row.categoria ?? null,
    estado: row.estado,
    activo,
    verificado,
    elegible: activo && verificado,
    fecha: row.fecha,
    fecha_actualizacion: row.fecha_actualizacion ?? row.fecha,
  };
}
