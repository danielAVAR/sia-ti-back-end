// Acceso a datos de incidentes. Solo SQL parametrizado.
import db from '../config/db.js';
import { buildIncidentWhere } from './filters.js';

const COLUMNAS = `
  i.id, i.titulo, i.descripcion, i.prioridad, i.estado,
  i.fecha_creacion, i.fecha_actualizacion, i.fecha_resolucion,
  i.categoria_id, c.nombre AS categoria_nombre,
  i.usuario_id, u.nombre AS usuario_nombre, u.area AS usuario_area`;

const FROM_INCIDENTE = `
  FROM incidente i
  JOIN categoria c ON c.id = i.categoria_id
  JOIN usuario u ON u.id = i.usuario_id`;

const ORDEN = {
  recientes: 'i.fecha_creacion DESC, i.id DESC',
  antiguos: 'i.fecha_creacion ASC, i.id ASC',
  prioridad: "FIELD(i.prioridad, 'CRITICA', 'ALTA', 'MEDIA', 'BAJA'), i.fecha_creacion DESC",
};

function toIncidente(row) {
  if (!row) return null;
  return {
    id: row.id,
    titulo: row.titulo,
    descripcion: row.descripcion,
    prioridad: row.prioridad,
    estado: row.estado,
    fecha_creacion: row.fecha_creacion,
    fecha_actualizacion: row.fecha_actualizacion,
    fecha_resolucion: row.fecha_resolucion,
    categoria: { id: row.categoria_id, nombre: row.categoria_nombre },
    usuario: { id: row.usuario_id, nombre: row.usuario_nombre, area: row.usuario_area },
    ...(row.total_consultas_ia !== undefined ? { total_consultas_ia: row.total_consultas_ia } : {}),
  };
}

export async function categoriaExists(id) {
  const [rows] = await db.query('SELECT 1 FROM categoria WHERE id = ? LIMIT 1', [id]);
  return rows.length > 0;
}

export async function usuarioExists(id) {
  const [rows] = await db.query('SELECT 1 FROM usuario WHERE id = ? LIMIT 1', [id]);
  return rows.length > 0;
}

export async function create({ titulo, descripcion, categoria_id, usuario_id, prioridad }) {
  const [result] = await db.query(
    `INSERT INTO incidente (titulo, descripcion, categoria_id, usuario_id, prioridad)
     VALUES (?, ?, ?, ?, COALESCE(?, 'MEDIA'))`,
    [titulo, descripcion, categoria_id, usuario_id, prioridad ?? null]
  );
  return result.insertId;
}

export async function findById(id) {
  const [rows] = await db.query(
    `SELECT ${COLUMNAS},
            (SELECT COUNT(*) FROM consulta_ia ci WHERE ci.incidente_id = i.id) AS total_consultas_ia
     ${FROM_INCIDENTE}
     WHERE i.id = ?`,
    [id]
  );
  return toIncidente(rows[0]);
}

export async function findAll(filters, { limit, offset, orden = 'recientes' }) {
  const { where, params } = buildIncidentWhere(filters, 'i');
  const orderBy = ORDEN[orden] || ORDEN.recientes;

  const [rows] = await db.query(`SELECT ${COLUMNAS} ${FROM_INCIDENTE} ${where} ORDER BY ${orderBy} LIMIT ? OFFSET ?`, [
    ...params,
    limit,
    offset,
  ]);
  const [[{ total }]] = await db.query(`SELECT COUNT(*) AS total FROM incidente i ${where}`, params);

  return { rows: rows.map(toIncidente), total };
}

// Cambio de estado dentro de una transaccion: bloquea la fila, valida la
// transicion con `canTransition` y ajusta fecha_resolucion.
export async function updateEstado(id, nuevoEstado, canTransition) {
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    const [rows] = await conn.query('SELECT id, estado FROM incidente WHERE id = ? FOR UPDATE', [id]);
    if (rows.length === 0) {
      await conn.rollback();
      return { found: false };
    }

    const actual = rows[0].estado;
    const check = canTransition(actual, nuevoEstado);
    if (!check.ok) {
      await conn.rollback();
      return { found: true, ok: false, actual, reason: check.reason };
    }

    // RESUELTO: se registra la fecha de resolucion.
    // CERRADO: conserva la fecha de resolucion; si se cierra sin resolver, se usa ahora.
    // ABIERTO / EN_PROGRESO (reapertura): se limpia.
    await conn.query(
      `UPDATE incidente
       SET estado = ?,
           fecha_resolucion = CASE
             WHEN ? = 'RESUELTO' THEN NOW()
             WHEN ? = 'CERRADO' THEN COALESCE(fecha_resolucion, NOW())
             ELSE NULL
           END
       WHERE id = ?`,
      [nuevoEstado, nuevoEstado, nuevoEstado, id]
    );

    await conn.commit();
    return { found: true, ok: true, anterior: actual };
  } catch (error) {
    await conn.rollback();
    throw error;
  } finally {
    conn.release();
  }
}
