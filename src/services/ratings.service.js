import { ratingsRepository } from '../repositories/ratings.repository.js';
import { toRatingDto } from '../dtos/ratings.dto.js';
import { ConflictError, NotFoundError } from '../utils/errors.js';

export function createRatingsService(repository = ratingsRepository) {
  return {
    async getRatingByResponseId(respuestaId) {
      if (!(await repository.responseExists(respuestaId))) {
        throw new NotFoundError(`La respuesta ${respuestaId} no existe`);
      }

      const rating = await repository.findByResponseId(respuestaId);
      if (!rating) {
        throw new NotFoundError(`La respuesta ${respuestaId} aun no tiene calificacion`);
      }
      return toRatingDto(rating);
    },

    async rateResponse(respuestaId, { puntuacion, comentario }) {
      if (!(await repository.responseExists(respuestaId))) {
        throw new NotFoundError(`La respuesta ${respuestaId} no existe`);
      }

      const existing = await repository.findByResponseId(respuestaId);
      if (existing) {
        throw new ConflictError(`La respuesta ${respuestaId} ya fue calificada`);
      }

      try {
        const created = await repository.create({
          respuestaId,
          puntuacion,
          comentario: comentario || null,
        });
        return toRatingDto(created);
      } catch (err) {
        if (err?.code === 'ER_DUP_ENTRY') {
          throw new ConflictError(`La respuesta ${respuestaId} ya fue calificada`);
        }
        throw err;
      }
    },
  };
}

export const ratingsService = createRatingsService();
