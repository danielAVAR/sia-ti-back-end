// Construye el WHERE de los filtros comunes sobre la tabla incidente.
// Devuelve SQL con placeholders + params: nunca se concatena un valor del usuario.
//
// @param {object} f filtros ya validados (req.dto)
// @param {string} alias alias de la tabla incidente en la consulta
export function buildIncidentWhere(f = {}, alias = 'i') {
  const conditions = [];
  const params = [];

  if (f.categoria_id) {
    conditions.push(`${alias}.categoria_id = ?`);
    params.push(f.categoria_id);
  }
  if (f.prioridad) {
    conditions.push(`${alias}.prioridad = ?`);
    params.push(f.prioridad);
  }
  if (f.estado) {
    conditions.push(`${alias}.estado = ?`);
    params.push(f.estado);
  }
  if (f.usuario_id) {
    conditions.push(`${alias}.usuario_id = ?`);
    params.push(f.usuario_id);
  }
  if (f.fecha_desde) {
    conditions.push(`${alias}.fecha_creacion >= ?`);
    params.push(f.fecha_desde);
  }
  if (f.fecha_hasta) {
    // fecha_hasta es inclusiva: se toma hasta el final de ese dia
    conditions.push(`${alias}.fecha_creacion < DATE_ADD(?, INTERVAL 1 DAY)`);
    params.push(f.fecha_hasta);
  }
  if (f.q) {
    conditions.push(`(${alias}.titulo LIKE ? OR ${alias}.descripcion LIKE ?)`);
    const like = `%${f.q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
    params.push(like, like);
  }

  return {
    where: conditions.length ? `WHERE ${conditions.join(' AND ')}` : '',
    // Mismas condiciones sin WHERE, para usarlas en un JOIN ... ON o despues de otro AND
    conditions: conditions.join(' AND '),
    params,
  };
}
