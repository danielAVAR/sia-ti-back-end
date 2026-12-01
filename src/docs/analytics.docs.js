// Documentacion OpenAPI de /api/analytics (RF06)
const filtros = [
  { name: 'fecha_desde', in: 'query', schema: { type: 'string', format: 'date' }, description: 'Inclusiva, sobre fecha_creacion' },
  { name: 'fecha_hasta', in: 'query', schema: { type: 'string', format: 'date' }, description: 'Inclusiva, sobre fecha_creacion' },
  { name: 'categoria_id', in: 'query', schema: { type: 'integer', minimum: 1 } },
  { name: 'prioridad', in: 'query', schema: { type: 'string', enum: ['BAJA', 'MEDIA', 'ALTA', 'CRITICA'] } },
];
const granularidad = { name: 'granularidad', in: 'query', schema: { type: 'string', enum: ['dia', 'semana'], default: 'semana' } };
const err = { 400: { description: 'Filtro invalido.', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } } };

const get = (summary, description, extra = []) => ({
  get: { tags: ['Analisis'], summary, description, parameters: [...filtros, ...extra], responses: { 200: { description: '{ data }' }, ...err } },
});

export const analyticsPaths = {
  '/analytics/summary': get('Resumen completo para el dashboard', 'Todas las metricas en una sola respuesta.', [granularidad]),
  '/analytics/total': get('1. Total de incidentes por periodo', 'total, primer_incidente, ultimo_incidente'),
  '/analytics/by-category': get('2. Incidentes por categoria (%)', '[{ categoria_id, categoria, total, porcentaje }] incluye categorias en 0'),
  '/analytics/trend': get('3. Tendencia diaria o semanal', 'Semana ISO (lunes). Periodos sin incidentes = 0. [{ periodo, semana_iso?, total, resueltos }]', [granularidad]),
  '/analytics/resolution-rate': get('4. Tasa de resolucion', 'RESUELTO + CERRADO sobre el total. { total, resueltos, pendientes, tasa_resolucion }'),
  '/analytics/avg-resolution-time': get('5. Tiempo promedio de resolucion por categoria (horas)', 'TIMESTAMPDIFF(MINUTE, fecha_creacion, fecha_resolucion)/60. { global, por_categoria[] }'),
  '/analytics/top-category': get('6. Categoria mas recurrente', '{ categoria_id, categoria, total, porcentaje } o null'),
  '/analytics/by-priority': get('7. Incidentes por prioridad (%)', '[{ prioridad, total, porcentaje }] de CRITICA a BAJA'),
};
