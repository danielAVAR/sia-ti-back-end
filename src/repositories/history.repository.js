// Persistencia del historial de consultas IA (RF08):
// consulta_ia -> respuesta_ia (1:1) -> fuente_respuesta (1:N) / calificacion (1:1)
import db from '../config/db.js';
import { ESTADOS_CONSULTA } from '../utils/constantes.js';

function toConsulta(row, fuentesPorRespuesta = new Map()) {
  return {
    id: row.id,
    incidente_id: row.incidente_id,
    pregunta: row.pregunta,
    estado: row.estado,
    mensaje_error: row.mensaje_error,
    fecha: row.fecha,
    fecha_actualizacion: row.fecha_actualizacion,
    respuesta: row.respuesta_id
      ? {
          id: row.respuesta_id,
          texto: row.respuesta,
          fecha: row.respuesta_fecha,
          fuentes: fuentesPorRespuesta.get(row.respuesta_id) || [],
          calificacion: row.calificacion_id
            ? { id: row.calificacion_id, puntuacion: row.puntuacion, comentario: row.comentario }
            : null,
        }
      : null,
  };
}

const SELECT_CONSULTA = `
  SELECT ci.id, ci.incidente_id, ci.pregunta, ci.estado, ci.mensaje_error, ci.fecha, ci.fecha_actualizacion,
         r.id AS respuesta_id, r.respuesta, r.fecha AS respuesta_fecha,
         cal.id AS calificacion_id, cal.puntuacion, cal.comentario
  FROM consulta_ia ci
  LEFT JOIN respuesta_ia r ON r.consulta_id = ci.id
  LEFT JOIN calificacion cal ON cal.respuesta_id = r.id`;

async function fuentesDe(respuestaIds) {
  const map = new Map();
  if (respuestaIds.length === 0) return map;
  const [rows] = await db.query(
    `SELECT f.respuesta_id, f.articulo_id, a.titulo, f.similitud
     FROM fuente_respuesta f
     JOIN articulo_conocimiento a ON a.id = f.articulo_id
     WHERE f.respuesta_id IN (?)
     ORDER BY f.similitud DESC`,
    [respuestaIds]
  );
  for (const f of rows) {
    if (!map.has(f.respuesta_id)) map.set(f.respuesta_id, []);
    map.get(f.respuesta_id).push({ articulo_id: f.articulo_id, titulo: f.titulo, similitud: Number(f.similitud) });
  }
  return map;
}

export async function incidenteExists(id) {
  const [rows] = await db.query('SELECT 1 FROM incidente WHERE id = ? LIMIT 1', [id]);
  return rows.length > 0;
}

export async function findByIncident(incidenteId, { estado } = {}) {
  const params = [incidenteId];
  let extra = '';
  if (estado) {
    extra = 'AND ci.estado = ?';
    params.push(estado);
  }
  const [rows] = await db.query(`${SELECT_CONSULTA} WHERE ci.incidente_id = ? ${extra} ORDER BY ci.fecha DESC, ci.id DESC`, params);
  const fuentes = await fuentesDe(rows.filter((r) => r.respuesta_id).map((r) => r.respuesta_id));
  return rows.map((r) => toConsulta(r, fuentes));
}

export async function findById(consultaId) {
  const [rows] = await db.query(`${SELECT_CONSULTA} WHERE ci.id = ?`, [consultaId]);
  if (rows.length === 0) return null;
  const fuentes = await fuentesDe(rows[0].respuesta_id ? [rows[0].respuesta_id] : []);
  return toConsulta(rows[0], fuentes);
}

export async function createConsulta(incidenteId, pregunta) {
  const [result] = await db.query(
    'INSERT INTO consulta_ia (incidente_id, pregunta, estado) VALUES (?, ?, ?)',
    [incidenteId, pregunta, ESTADOS_CONSULTA.PENDIENTE]
  );
  return result.insertId;
}

/**
 * Cierra una consulta PENDIENTE en una transaccion.
 * - estado RESPONDIDA / SIN_RESULTADOS: guarda respuesta (si hay texto) y fuentes
 * - estado ERROR: guarda mensaje_error
 * Devuelve { found, ok, actual }.
 */
export async function finishConsulta(consultaId, { estado, respuesta = null, fuentes = [], mensajeError = null }) {
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    const [rows] = await conn.query('SELECT id, estado FROM consulta_ia WHERE id = ? FOR UPDATE', [consultaId]);
    if (rows.length === 0) {
      await conn.rollback();
      return { found: false };
    }
    if (rows[0].estado !== ESTADOS_CONSULTA.PENDIENTE) {
      await conn.rollback();
      return { found: true, ok: false, actual: rows[0].estado };
    }

    if (respuesta) {
      const [ins] = await conn.query('INSERT INTO respuesta_ia (consulta_id, respuesta) VALUES (?, ?)', [consultaId, respuesta]);
      if (fuentes.length > 0) {
        await conn.query('INSERT INTO fuente_respuesta (respuesta_id, articulo_id, similitud) VALUES ?', [
          fuentes.map((f) => [ins.insertId, f.articulo_id, f.similitud]),
        ]);
      }
    }

    await conn.query('UPDATE consulta_ia SET estado = ?, mensaje_error = ? WHERE id = ?', [estado, mensajeError, consultaId]);

    await conn.commit();
    return { found: true, ok: true };
  } catch (error) {
    await conn.rollback();
    throw error;
  } finally {
    conn.release();
  }
}
