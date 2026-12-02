// Consultas analiticas (RF06). Todas se calculan en MySQL sobre datos reales;
// el SQL equivalente y documentado esta en sql/analytics/queries.sql.
//
// Filtros comunes (todos opcionales): fecha_desde, fecha_hasta (sobre
// fecha_creacion, inclusivos), categoria_id, prioridad.
import db from '../config/db.js';
import { buildIncidentWhere } from './filters.js';

// Expresion SQL "esta resuelto"
const RESUELTO = "i.estado IN ('RESUELTO', 'CERRADO')";

// Une el WHERE de filtros con condiciones extra
function whereWith(filters, extra = []) {
  const { conditions, params } = buildIncidentWhere(filters, 'i');
  const all = [conditions, ...extra].filter(Boolean);
  return { where: all.length ? `WHERE ${all.join(' AND ')}` : '', params };
}

// 1. Total de incidentes en el periodo
export async function totalByPeriod(filters) {
  const { where, params } = whereWith(filters);
  const [[row]] = await db.query(
    `SELECT COUNT(*) AS total,
            MIN(i.fecha_creacion) AS primer_incidente,
            MAX(i.fecha_creacion) AS ultimo_incidente
     FROM incidente i ${where}`,
    params
  );
  return row;
}

// 2. Incidentes por categoria con porcentaje (incluye categorias en 0)
export async function byCategory(filters) {
  const { categoria_id, ...rest } = filters;
  const { conditions, params } = buildIncidentWhere(rest, 'i');
  const on = conditions ? `AND ${conditions}` : '';
  const where = categoria_id ? 'WHERE c.id = ?' : '';
  const [rows] = await db.query(
    `SELECT c.id AS categoria_id,
            c.nombre AS categoria,
            COUNT(i.id) AS total,
            COALESCE(ROUND(COUNT(i.id) * 100 / NULLIF(SUM(COUNT(i.id)) OVER (), 0), 2), 0) AS porcentaje
     FROM categoria c
     LEFT JOIN incidente i ON i.categoria_id = c.id ${on}
     ${where}
     GROUP BY c.id, c.nombre
     ORDER BY total DESC, c.nombre ASC`,
    categoria_id ? [...params, categoria_id] : params
  );
  return rows;
}

// 3. Tendencia diaria o semanal (semana ISO, empieza el lunes)
export async function trend(filters, granularidad = 'semana') {
  const { where, params } = whereWith(filters);
  const periodo =
    granularidad === 'dia'
      ? 'DATE(i.fecha_creacion)'
      : 'DATE_SUB(DATE(i.fecha_creacion), INTERVAL WEEKDAY(i.fecha_creacion) DAY)';
  const [rows] = await db.query(
    `SELECT ${periodo} AS periodo,
            ${granularidad === 'dia' ? '' : 'MIN(YEARWEEK(i.fecha_creacion, 3)) AS semana_iso,'}
            COUNT(*) AS total,
            SUM(${RESUELTO}) AS resueltos
     FROM incidente i ${where}
     GROUP BY periodo
     ORDER BY periodo ASC`,
    params
  );
  return rows.map((r) => ({ ...r, resueltos: Number(r.resueltos) }));
}

// 4. Tasa de resolucion
export async function resolutionRate(filters) {
  const { where, params } = whereWith(filters);
  const [[row]] = await db.query(
    `SELECT COUNT(*) AS total,
            COALESCE(SUM(${RESUELTO}), 0) AS resueltos,
            COALESCE(SUM(NOT ${RESUELTO}), 0) AS pendientes,
            COALESCE(ROUND(SUM(${RESUELTO}) * 100 / NULLIF(COUNT(*), 0), 2), 0) AS tasa_resolucion
     FROM incidente i ${where}`,
    params
  );
  return {
    total: row.total,
    resueltos: Number(row.resueltos),
    pendientes: Number(row.pendientes),
    tasa_resolucion: Number(row.tasa_resolucion),
  };
}

// 5. Tiempo promedio de resolucion por categoria (horas)
export async function avgResolutionTimeByCategory(filters) {
  const { where, params } = whereWith(filters, [RESUELTO, 'i.fecha_resolucion IS NOT NULL']);
  const [rows] = await db.query(
    `SELECT c.id AS categoria_id,
            c.nombre AS categoria,
            COUNT(*) AS resueltos,
            ROUND(AVG(TIMESTAMPDIFF(MINUTE, i.fecha_creacion, i.fecha_resolucion)) / 60, 2) AS promedio_horas,
            ROUND(MIN(TIMESTAMPDIFF(MINUTE, i.fecha_creacion, i.fecha_resolucion)) / 60, 2) AS minimo_horas,
            ROUND(MAX(TIMESTAMPDIFF(MINUTE, i.fecha_creacion, i.fecha_resolucion)) / 60, 2) AS maximo_horas
     FROM incidente i
     JOIN categoria c ON c.id = i.categoria_id
     ${where}
     GROUP BY c.id, c.nombre
     ORDER BY promedio_horas DESC`,
    params
  );
  return rows.map((r) => ({
    ...r,
    promedio_horas: Number(r.promedio_horas),
    minimo_horas: Number(r.minimo_horas),
    maximo_horas: Number(r.maximo_horas),
  }));
}

// Promedio global (para la tarjeta del dashboard)
export async function avgResolutionTimeGlobal(filters) {
  const { where, params } = whereWith(filters, [RESUELTO, 'i.fecha_resolucion IS NOT NULL']);
  const [[row]] = await db.query(
    `SELECT COUNT(*) AS resueltos,
            ROUND(AVG(TIMESTAMPDIFF(MINUTE, i.fecha_creacion, i.fecha_resolucion)) / 60, 2) AS promedio_horas
     FROM incidente i ${where}`,
    params
  );
  return { resueltos: row.resueltos, promedio_horas: row.promedio_horas === null ? null : Number(row.promedio_horas) };
}

// 6. Categoria mas recurrente (empate: orden alfabetico)
export async function topCategory(filters) {
  const { where, params } = whereWith(filters);
  const [rows] = await db.query(
    `SELECT c.id AS categoria_id,
            c.nombre AS categoria,
            COUNT(*) AS total,
            ROUND(COUNT(*) * 100 / SUM(COUNT(*)) OVER (), 2) AS porcentaje
     FROM incidente i
     JOIN categoria c ON c.id = i.categoria_id
     ${where}
     GROUP BY c.id, c.nombre
     ORDER BY total DESC, c.nombre ASC
     LIMIT 1`,
    params
  );
  return rows[0] || null;
}

// 7. Incidentes por prioridad con porcentaje
export async function byPriority(filters) {
  const { where, params } = whereWith(filters);
  const [rows] = await db.query(
    `SELECT i.prioridad,
            COUNT(*) AS total,
            ROUND(COUNT(*) * 100 / SUM(COUNT(*)) OVER (), 2) AS porcentaje
     FROM incidente i ${where}
     GROUP BY i.prioridad
     ORDER BY FIELD(i.prioridad, 'CRITICA', 'ALTA', 'MEDIA', 'BAJA')`,
    params
  );
  return rows;
}
