-- =============================================================================
-- Consultas analiticas obligatorias (RF06)
-- Son las mismas que ejecuta src/repositories/analytics.repository.js.
-- Se pueden correr tal cual en MySQL Workbench / cliente mysql para comparar
-- con las respuestas de /api/analytics (pruebas 4 y 5).
--
-- Filtros (NULL = sin filtro). Las fechas son inclusivas y se aplican sobre
-- fecha_creacion. En la API se envian como query string:
--   /api/analytics/<endpoint>?fecha_desde=2026-06-01&fecha_hasta=2026-11-30&categoria_id=3&prioridad=ALTA
--
-- "Resuelto" = estado RESUELTO o CERRADO.
-- =============================================================================
USE sai_ti;

SET @fecha_desde  = '2026-06-01';  -- o NULL
SET @fecha_hasta  = '2026-11-30';  -- o NULL
SET @categoria_id = NULL;          -- ej. 3 (Conectividad)
SET @prioridad    = NULL;          -- 'BAJA' | 'MEDIA' | 'ALTA' | 'CRITICA'

-- -----------------------------------------------------------------------------
-- 1. Total de incidentes por periodo            GET /api/analytics/total
-- -----------------------------------------------------------------------------
SELECT COUNT(*)              AS total,
       MIN(i.fecha_creacion) AS primer_incidente,
       MAX(i.fecha_creacion) AS ultimo_incidente
FROM incidente i
WHERE (@fecha_desde  IS NULL OR i.fecha_creacion >= @fecha_desde)
  AND (@fecha_hasta  IS NULL OR i.fecha_creacion <  DATE_ADD(@fecha_hasta, INTERVAL 1 DAY))
  AND (@categoria_id IS NULL OR i.categoria_id = @categoria_id)
  AND (@prioridad    IS NULL OR i.prioridad = @prioridad);

-- -----------------------------------------------------------------------------
-- 2. Incidentes por categoria con porcentaje    GET /api/analytics/by-category
--    LEFT JOIN para mostrar tambien las categorias sin incidentes (0 %).
--    El porcentaje usa una funcion de ventana sobre el total del resultado.
-- -----------------------------------------------------------------------------
SELECT c.id     AS categoria_id,
       c.nombre AS categoria,
       COUNT(i.id) AS total,
       COALESCE(ROUND(COUNT(i.id) * 100 / NULLIF(SUM(COUNT(i.id)) OVER (), 0), 2), 0) AS porcentaje
FROM categoria c
LEFT JOIN incidente i
       ON i.categoria_id = c.id
      AND (@fecha_desde IS NULL OR i.fecha_creacion >= @fecha_desde)
      AND (@fecha_hasta IS NULL OR i.fecha_creacion <  DATE_ADD(@fecha_hasta, INTERVAL 1 DAY))
      AND (@prioridad   IS NULL OR i.prioridad = @prioridad)
WHERE (@categoria_id IS NULL OR c.id = @categoria_id)
GROUP BY c.id, c.nombre
ORDER BY total DESC, c.nombre ASC;

-- -----------------------------------------------------------------------------
-- 3a. Tendencia semanal (semana ISO, inicia lunes)   GET /api/analytics/trend
--     periodo = lunes de la semana; semana_iso = YEARWEEK(fecha, 3)
--     (la API completa con 0 las semanas sin incidentes)
-- -----------------------------------------------------------------------------
SELECT DATE_SUB(DATE(i.fecha_creacion), INTERVAL WEEKDAY(i.fecha_creacion) DAY) AS periodo,
       MIN(YEARWEEK(i.fecha_creacion, 3)) AS semana_iso,
       COUNT(*) AS total,
       SUM(i.estado IN ('RESUELTO', 'CERRADO')) AS resueltos
FROM incidente i
WHERE (@fecha_desde  IS NULL OR i.fecha_creacion >= @fecha_desde)
  AND (@fecha_hasta  IS NULL OR i.fecha_creacion <  DATE_ADD(@fecha_hasta, INTERVAL 1 DAY))
  AND (@categoria_id IS NULL OR i.categoria_id = @categoria_id)
  AND (@prioridad    IS NULL OR i.prioridad = @prioridad)
GROUP BY periodo
ORDER BY periodo ASC;

-- -----------------------------------------------------------------------------
-- 3b. Tendencia diaria              GET /api/analytics/trend?granularidad=dia
-- -----------------------------------------------------------------------------
SELECT DATE(i.fecha_creacion) AS periodo,
       COUNT(*) AS total,
       SUM(i.estado IN ('RESUELTO', 'CERRADO')) AS resueltos
FROM incidente i
WHERE (@fecha_desde  IS NULL OR i.fecha_creacion >= @fecha_desde)
  AND (@fecha_hasta  IS NULL OR i.fecha_creacion <  DATE_ADD(@fecha_hasta, INTERVAL 1 DAY))
  AND (@categoria_id IS NULL OR i.categoria_id = @categoria_id)
  AND (@prioridad    IS NULL OR i.prioridad = @prioridad)
GROUP BY periodo
ORDER BY periodo ASC;

-- -----------------------------------------------------------------------------
-- 4. Tasa de resolucion                       GET /api/analytics/resolution-rate
-- -----------------------------------------------------------------------------
SELECT COUNT(*) AS total,
       COALESCE(SUM(i.estado IN ('RESUELTO', 'CERRADO')), 0)     AS resueltos,
       COALESCE(SUM(i.estado NOT IN ('RESUELTO', 'CERRADO')), 0) AS pendientes,
       COALESCE(ROUND(SUM(i.estado IN ('RESUELTO', 'CERRADO')) * 100 / NULLIF(COUNT(*), 0), 2), 0) AS tasa_resolucion
FROM incidente i
WHERE (@fecha_desde  IS NULL OR i.fecha_creacion >= @fecha_desde)
  AND (@fecha_hasta  IS NULL OR i.fecha_creacion <  DATE_ADD(@fecha_hasta, INTERVAL 1 DAY))
  AND (@categoria_id IS NULL OR i.categoria_id = @categoria_id)
  AND (@prioridad    IS NULL OR i.prioridad = @prioridad);

-- -----------------------------------------------------------------------------
-- 5. Tiempo promedio de resolucion por categoria (horas)
--                                         GET /api/analytics/avg-resolution-time
--    Solo incidentes resueltos con fecha_resolucion.
-- -----------------------------------------------------------------------------
SELECT c.id     AS categoria_id,
       c.nombre AS categoria,
       COUNT(*) AS resueltos,
       ROUND(AVG(TIMESTAMPDIFF(MINUTE, i.fecha_creacion, i.fecha_resolucion)) / 60, 2) AS promedio_horas,
       ROUND(MIN(TIMESTAMPDIFF(MINUTE, i.fecha_creacion, i.fecha_resolucion)) / 60, 2) AS minimo_horas,
       ROUND(MAX(TIMESTAMPDIFF(MINUTE, i.fecha_creacion, i.fecha_resolucion)) / 60, 2) AS maximo_horas
FROM incidente i
JOIN categoria c ON c.id = i.categoria_id
WHERE i.estado IN ('RESUELTO', 'CERRADO')
  AND i.fecha_resolucion IS NOT NULL
  AND (@fecha_desde  IS NULL OR i.fecha_creacion >= @fecha_desde)
  AND (@fecha_hasta  IS NULL OR i.fecha_creacion <  DATE_ADD(@fecha_hasta, INTERVAL 1 DAY))
  AND (@categoria_id IS NULL OR i.categoria_id = @categoria_id)
  AND (@prioridad    IS NULL OR i.prioridad = @prioridad)
GROUP BY c.id, c.nombre
ORDER BY promedio_horas DESC;

-- 5b. Promedio global (tarjeta del dashboard)
SELECT COUNT(*) AS resueltos,
       ROUND(AVG(TIMESTAMPDIFF(MINUTE, i.fecha_creacion, i.fecha_resolucion)) / 60, 2) AS promedio_horas
FROM incidente i
WHERE i.estado IN ('RESUELTO', 'CERRADO')
  AND i.fecha_resolucion IS NOT NULL
  AND (@fecha_desde  IS NULL OR i.fecha_creacion >= @fecha_desde)
  AND (@fecha_hasta  IS NULL OR i.fecha_creacion <  DATE_ADD(@fecha_hasta, INTERVAL 1 DAY))
  AND (@categoria_id IS NULL OR i.categoria_id = @categoria_id)
  AND (@prioridad    IS NULL OR i.prioridad = @prioridad);

-- -----------------------------------------------------------------------------
-- 6. Categoria mas recurrente                   GET /api/analytics/top-category
--    Empate: gana la primera en orden alfabetico.
-- -----------------------------------------------------------------------------
SELECT c.id     AS categoria_id,
       c.nombre AS categoria,
       COUNT(*) AS total,
       ROUND(COUNT(*) * 100 / SUM(COUNT(*)) OVER (), 2) AS porcentaje
FROM incidente i
JOIN categoria c ON c.id = i.categoria_id
WHERE (@fecha_desde  IS NULL OR i.fecha_creacion >= @fecha_desde)
  AND (@fecha_hasta  IS NULL OR i.fecha_creacion <  DATE_ADD(@fecha_hasta, INTERVAL 1 DAY))
  AND (@categoria_id IS NULL OR i.categoria_id = @categoria_id)
  AND (@prioridad    IS NULL OR i.prioridad = @prioridad)
GROUP BY c.id, c.nombre
ORDER BY total DESC, c.nombre ASC
LIMIT 1;

-- -----------------------------------------------------------------------------
-- 7. Incidentes por prioridad con porcentaje    GET /api/analytics/by-priority
-- -----------------------------------------------------------------------------
SELECT i.prioridad,
       COUNT(*) AS total,
       ROUND(COUNT(*) * 100 / SUM(COUNT(*)) OVER (), 2) AS porcentaje
FROM incidente i
WHERE (@fecha_desde  IS NULL OR i.fecha_creacion >= @fecha_desde)
  AND (@fecha_hasta  IS NULL OR i.fecha_creacion <  DATE_ADD(@fecha_hasta, INTERVAL 1 DAY))
  AND (@categoria_id IS NULL OR i.categoria_id = @categoria_id)
  AND (@prioridad    IS NULL OR i.prioridad = @prioridad)
GROUP BY i.prioridad
ORDER BY FIELD(i.prioridad, 'CRITICA', 'ALTA', 'MEDIA', 'BAJA');

-- -----------------------------------------------------------------------------
-- Prueba 4 - filtrar por categoria vs BD:
--   GET /api/incidents?categoria_id=3  -> pagination.total debe ser igual a:
-- -----------------------------------------------------------------------------
SELECT COUNT(*) AS total_categoria FROM incidente WHERE categoria_id = 3;
