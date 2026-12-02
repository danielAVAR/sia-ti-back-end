import db from '../config/db.js';

export function createRatingsRepository(pool = db) {
  return {
    async responseExists(respuestaId) {
      const [rows] = await pool.query('SELECT 1 FROM respuesta_ia WHERE id = ? LIMIT 1', [respuestaId]);
      return rows.length > 0;
    },

    async findByResponseId(respuestaId) {
      const [rows] = await pool.query(
        'SELECT id, respuesta_id, puntuacion, comentario FROM calificacion WHERE respuesta_id = ?',
        [respuestaId]
      );
      return rows[0] || null;
    },

    async create({ respuestaId, puntuacion, comentario }) {
      const [result] = await pool.query(
        'INSERT INTO calificacion (respuesta_id, puntuacion, comentario) VALUES (?, ?, ?)',
        [respuestaId, puntuacion, comentario || null]
      );
      const [rows] = await pool.query(
        'SELECT id, respuesta_id, puntuacion, comentario FROM calificacion WHERE id = ?',
        [result.insertId]
      );
      return rows[0];
    },
  };
}

export const ratingsRepository = createRatingsRepository();
