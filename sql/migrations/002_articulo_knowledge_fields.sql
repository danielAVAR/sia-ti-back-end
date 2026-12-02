-- =============================================================================
-- Migracion 002 - Campos de base de conocimiento (W-06 / W-05 / RF02)
-- Aditiva sobre sql/schema.sql y 001_schema_review.sql (MySQL 8.0.16+).
-- Agrega categoria_id, activo, verificado y fecha_actualizacion a articulo_conocimiento.
-- La columna `verificado` coincide exactamente con n8n.mapper.js y consultaIa.repository.js.
-- =============================================================================
USE sai_ti;

ALTER TABLE articulo_conocimiento
    ADD COLUMN categoria_id INT UNSIGNED NULL AFTER solucion,
    ADD COLUMN activo TINYINT(1) NOT NULL DEFAULT 0 AFTER estado,
    ADD COLUMN verificado TINYINT(1) NOT NULL DEFAULT 0 AFTER activo,
    ADD COLUMN fecha_actualizacion DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP AFTER fecha;

ALTER TABLE articulo_conocimiento
    ADD CONSTRAINT fk_articulo_categoria
        FOREIGN KEY (categoria_id) REFERENCES categoria(id)
        ON UPDATE CASCADE ON DELETE RESTRICT;

CREATE INDEX idx_articulo_categoria ON articulo_conocimiento(categoria_id);
CREATE INDEX idx_articulo_elegible ON articulo_conocimiento(activo, verificado);
