import db from '../config/db.js';

export function createCatalogsRepository(pool = db) {
  return {
    async findAllCategories({ search } = {}) {
      const params = [];
      let sql = 'SELECT id, nombre, descripcion FROM categoria';
      if (search) {
        sql += ' WHERE nombre LIKE ? OR descripcion LIKE ?';
        const like = `%${search}%`;
        params.push(like, like);
      }
      sql += ' ORDER BY nombre ASC';
      const [rows] = await pool.query(sql, params);
      return rows;
    },

    async findCategoryById(id) {
      const [rows] = await pool.query('SELECT id, nombre, descripcion FROM categoria WHERE id = ?', [id]);
      return rows[0] || null;
    },

    async findAllUsers({ search, area } = {}) {
      const conditions = [];
      const params = [];
      if (area) {
        conditions.push('area = ?');
        params.push(area);
      }
      if (search) {
        conditions.push('(nombre LIKE ? OR correo LIKE ?)');
        const like = `%${search}%`;
        params.push(like, like);
      }
      const where = conditions.length ? ` WHERE ${conditions.join(' AND ')}` : '';
      const [rows] = await pool.query(
        `SELECT id, nombre, correo, area FROM usuario${where} ORDER BY nombre ASC`,
        params,
      );
      return rows;
    },
  };
}

export const catalogsRepository = createCatalogsRepository();
