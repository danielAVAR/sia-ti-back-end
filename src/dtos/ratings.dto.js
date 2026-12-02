import { idParam } from './common.dto.js';

export function normalizeRatingBody(req, res, next) {
  const b = req.body || {};
  req.body = {
    ...b,
    puntuacion: b.puntuacion ?? b.rating ?? b.score,
    comentario: b.comentario ?? b.comment,
  };
  next();
}

export const ratingResponseIdDto = idParam('id', 'El id de respuesta');

export const createRatingDto = {
  ...ratingResponseIdDto,
  puntuacion: {
    in: ['body'],
    exists: { options: { checkNull: true }, errorMessage: 'puntuacion es obligatoria' },
    isInt: { options: { min: 1, max: 5 }, errorMessage: 'puntuacion debe ser un entero entre 1 y 5' },
    toInt: true,
  },
  comentario: {
    in: ['body'],
    optional: { options: { values: 'null' } },
    isString: { errorMessage: 'comentario debe ser texto' },
    trim: true,
    isLength: { options: { max: 1000 }, errorMessage: 'comentario no puede superar 1000 caracteres' },
  },
};

export function toRatingDto(row) {
  return {
    id: row.id,
    respuesta_id: row.respuesta_id,
    puntuacion: row.puntuacion,
    comentario: row.comentario ?? null,
  };
}
