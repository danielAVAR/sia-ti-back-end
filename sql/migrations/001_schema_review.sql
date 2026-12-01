-- =============================================================================
-- Migracion 001 - Revision del esquema (D-03)
-- Aplica sobre una base sai_ti creada con la version anterior de schema.sql.
-- Si la base se crea desde cero con el schema.sql actual, NO hace falta correrla.
--
-- Cambios:
--   1. incidente.fecha_cierre -> fecha_resolucion (nombre que usa RF01 / D-06)
--   2. CHECK de titulo y descripcion no vacios (prueba 7: descripcion vacia)
--   3. Indice propio por prioridad (el compuesto estado,prioridad no sirve
--      cuando solo se filtra por prioridad)
--   4. consulta_ia.estado con los estados de RF08:
--      PENDIENTE / RESPONDIDA / SIN_RESULTADOS / ERROR
--      (+ mensaje_error y fecha_actualizacion para registrar fallos)
--   5. Indice (incidente_id, fecha) para el historial ordenado por incidente
--
-- Requiere MySQL 8.0.16+ (CHECK constraints).
-- =============================================================================
USE sai_ti;

-- 1. Renombrar fecha_cierre (hay que soltar el CHECK que la referencia)
ALTER TABLE incidente DROP CHECK chk_incidente_cierre;
ALTER TABLE incidente RENAME COLUMN fecha_cierre TO fecha_resolucion;
ALTER TABLE incidente
    ADD CONSTRAINT chk_incidente_resolucion
        CHECK (fecha_resolucion IS NULL OR fecha_resolucion >= fecha_creacion);

-- 2. Titulo y descripcion no pueden ser solo espacios
--    (falla si ya existen filas vacias: corregirlas antes)
ALTER TABLE incidente
    ADD CONSTRAINT chk_incidente_titulo CHECK (CHAR_LENGTH(TRIM(titulo)) > 0),
    ADD CONSTRAINT chk_incidente_descripcion CHECK (CHAR_LENGTH(TRIM(descripcion)) > 0);

-- 3. Indice por prioridad
ALTER TABLE incidente ADD INDEX idx_incidente_prioridad (prioridad);

-- 4. Estados de consulta_ia
UPDATE consulta_ia SET estado = 'PENDIENTE' WHERE estado = 'PROCESANDO';
ALTER TABLE consulta_ia
    MODIFY estado ENUM('PENDIENTE','RESPONDIDA','SIN_RESULTADOS','ERROR') NOT NULL DEFAULT 'PENDIENTE',
    ADD COLUMN mensaje_error VARCHAR(500) NULL AFTER estado,
    ADD COLUMN fecha_actualizacion DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP AFTER mensaje_error,
    ADD CONSTRAINT chk_consulta_pregunta CHECK (CHAR_LENGTH(TRIM(pregunta)) > 0);

-- 5. Indice compuesto para el historial (se crea antes de soltar el viejo,
--    porque la FK necesita siempre un indice que empiece por incidente_id)
ALTER TABLE consulta_ia ADD INDEX idx_consulta_incidente_fecha (incidente_id, fecha);
ALTER TABLE consulta_ia DROP INDEX idx_consulta_incidente;
