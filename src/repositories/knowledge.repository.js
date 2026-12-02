import db from '../config/db.js';

const BASE_SELECT = `
  SELECT a.id, a.titulo, a.problema, a.sintomas, a.causa, a.solucion,
         a.categoria_id, c.nombre AS categoria, a.estado, a.activo, a.verificado,
         a.fecha, a.fecha_actualizacion
  FROM articulo_conocimiento a
  LEFT JOIN categoria c ON c.id = a.categoria_id
`;

export function createKnowledgeRepository(pool = db) {
  return {
    async findAll({ search, categoryId, onlyEligible } = {}) {
      const conditions = [];
      const params = [];

      if (onlyEligible) conditions.push('a.activo = 1 AND a.verificado = 1');
      if (categoryId) {
        conditions.push('a.categoria_id = ?');
        params.push(categoryId);
      }
      if (search) {
        conditions.push('(a.titulo LIKE ? OR a.problema LIKE ? OR a.sintomas LIKE ? OR a.causa LIKE ? OR a.solucion LIKE ?)');
        const like = `%${search}%`;
        params.push(like, like, like, like, like);
      }

      const where = conditions.length ? ` WHERE ${conditions.join(' AND ')}` : '';
      const [rows] = await pool.query(`${BASE_SELECT}${where} ORDER BY a.id DESC`, params);
      return rows;
    },

    async findById(id) {
      const [rows] = await pool.query(`${BASE_SELECT} WHERE a.id = ?`, [id]);
      return rows[0] || null;
    },

    async categoryExists(categoryId) {
      const [rows] = await pool.query('SELECT 1 FROM categoria WHERE id = ? LIMIT 1', [categoryId]);
      return rows.length > 0;
    },

    async create({ titulo, problema, sintomas, causa, solucion, categoriaId, estado }) {
      const [result] = await pool.query(
        `INSERT INTO articulo_conocimiento (titulo, problema, sintomas, causa, solucion, categoria_id, estado, activo, verificado)
         VALUES (?, ?, ?, ?, ?, ?, ?, 0, 0)`,
        [titulo, problema, sintomas, causa, solucion, categoriaId, estado]
      );
      return this.findById(result.insertId);
    },

    async update(id, { titulo, problema, sintomas, causa, solucion, categoriaId }) {
      await pool.query(
        `UPDATE articulo_conocimiento
         SET titulo = ?, problema = ?, sintomas = ?, causa = ?, solucion = ?, categoria_id = ?
         WHERE id = ?`,
        [titulo, problema, sintomas, causa, solucion, categoriaId, id]
      );
      return this.findById(id);
    },

    async updateFlags(id, { activo, verificado, estado }) {
      await pool.query(
        `UPDATE articulo_conocimiento
         SET activo = ?, verificado = ?, estado = ?
         WHERE id = ?`,
        [activo ? 1 : 0, verificado ? 1 : 0, estado, id]
      );
      return this.findById(id);
    },
  };
}

export const knowledgeRepository = createKnowledgeRepository();
