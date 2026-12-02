// Servicio de analisis de datos (RF06). No calcula metricas en JS: solo
// completa con 0 los periodos/prioridades sin incidentes para que los
// graficos tengan el eje continuo.
import * as repo from '../repositories/analytics.repository.js';
import { PRIORIDADES } from '../utils/constantes.js';

const DAY = 86400000;
const toMs = (ymd) => Date.parse(`${ymd}T00:00:00Z`);
const toYmd = (ms) => new Date(ms).toISOString().slice(0, 10);

function mondayOf(ymd) {
  const ms = toMs(ymd);
  const dow = (new Date(ms).getUTCDay() + 6) % 7; // lunes = 0
  return toYmd(ms - dow * DAY);
}

// Igual que YEARWEEK(fecha, 3) de MySQL (semana ISO 8601)
function isoYearWeek(ymd) {
  const d = new Date(toMs(ymd));
  const dow = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - dow + 3); // jueves de esa semana
  const year = d.getUTCFullYear();
  const dayOfYear = Math.floor((d - Date.UTC(year, 0, 1)) / DAY) + 1;
  const week = Math.floor((dayOfYear - 1) / 7) + 1;
  return year * 100 + week;
}

function fillTrend(rows, granularidad, filters) {
  if (rows.length === 0 && !(filters.fecha_desde && filters.fecha_hasta)) return [];
  const step = granularidad === 'dia' ? DAY : 7 * DAY;
  const align = granularidad === 'dia' ? (d) => d : mondayOf;

  const first = align(filters.fecha_desde || rows[0].periodo);
  const last = align(filters.fecha_hasta || rows[rows.length - 1].periodo);
  const byPeriodo = new Map(rows.map((r) => [r.periodo, r]));

  const out = [];
  for (let ms = toMs(first); ms <= toMs(last); ms += step) {
    const periodo = toYmd(ms);
    const found = byPeriodo.get(periodo);
    const base = { periodo, total: found?.total ?? 0, resueltos: found?.resueltos ?? 0 };
    out.push(granularidad === 'dia' ? base : { periodo, semana_iso: found?.semana_iso ?? isoYearWeek(periodo), total: base.total, resueltos: base.resueltos });
  }
  return out;
}

export const total = (filters) => repo.totalByPeriod(filters).then((r) => ({ ...r, filtros: filters }));

export const byCategory = (filters) => repo.byCategory(filters);

export async function trend(filters, granularidad = 'semana') {
  const rows = await repo.trend(filters, granularidad);
  return fillTrend(rows, granularidad, filters);
}

export const resolutionRate = (filters) => repo.resolutionRate(filters);

export async function avgResolutionTime(filters) {
  const [porCategoria, global] = await Promise.all([
    repo.avgResolutionTimeByCategory(filters),
    repo.avgResolutionTimeGlobal(filters),
  ]);
  return { global, por_categoria: porCategoria };
}

export const topCategory = (filters) => repo.topCategory(filters);

export async function byPriority(filters) {
  const rows = await repo.byPriority(filters);
  const map = new Map(rows.map((r) => [r.prioridad, r]));
  // Orden de mayor a menor urgencia, con 0 en las que no tienen incidentes
  return [...PRIORIDADES].reverse().map((p) => map.get(p) || { prioridad: p, total: 0, porcentaje: 0 });
}

// Todo junto para el dashboard (RF07): una sola peticion por cambio de filtro
export async function summary(filters, granularidad = 'semana') {
  const [totalRes, categorias, tendencia, tasa, tiempo, top, prioridades] = await Promise.all([
    repo.totalByPeriod(filters),
    byCategory(filters),
    trend(filters, granularidad),
    resolutionRate(filters),
    avgResolutionTime(filters),
    topCategory(filters),
    byPriority(filters),
  ]);
  return {
    filtros: filters,
    total: totalRes.total,
    tasa_resolucion: tasa,
    tiempo_promedio_resolucion: tiempo,
    categoria_mas_recurrente: top,
    por_categoria: categorias,
    por_prioridad: prioridades,
    tendencia: { granularidad, datos: tendencia },
  };
}
