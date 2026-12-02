CREATE DATABASE IF NOT EXISTS sai_ti
    CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

USE sai_ti;

CREATE TABLE IF NOT EXISTS usuario (
    id      INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    nombre  VARCHAR(120) NOT NULL,
    correo  VARCHAR(150) NOT NULL,
    area    VARCHAR(100) NOT NULL,
    CONSTRAINT uq_usuario_correo UNIQUE (correo),
    INDEX idx_usuario_area (area)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS categoria (
    id           INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    nombre       VARCHAR(100) NOT NULL,
    descripcion  VARCHAR(500) NULL,
    CONSTRAINT uq_categoria_nombre UNIQUE (nombre)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS incidente (
    id                  INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    titulo              VARCHAR(200) NOT NULL,
    descripcion         TEXT NOT NULL,
    categoria_id        INT UNSIGNED NOT NULL,
    prioridad           ENUM('BAJA','MEDIA','ALTA','CRITICA') NOT NULL DEFAULT 'MEDIA',
    estado              ENUM('ABIERTO','EN_PROGRESO','RESUELTO','CERRADO') NOT NULL DEFAULT 'ABIERTO',
    fecha_creacion      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    fecha_actualizacion DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    -- Se llena cuando el incidente pasa a RESUELTO (o CERRADO sin haberse resuelto)
    fecha_resolucion    DATETIME NULL,
    usuario_id          INT UNSIGNED NOT NULL,
    CONSTRAINT fk_incidente_categoria FOREIGN KEY (categoria_id)
        REFERENCES categoria(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_incidente_usuario FOREIGN KEY (usuario_id)
        REFERENCES usuario(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT chk_incidente_resolucion CHECK (fecha_resolucion IS NULL OR fecha_resolucion >= fecha_creacion),
    CONSTRAINT chk_incidente_titulo CHECK (CHAR_LENGTH(TRIM(titulo)) > 0),
    CONSTRAINT chk_incidente_descripcion CHECK (CHAR_LENGTH(TRIM(descripcion)) > 0),
    INDEX idx_incidente_categoria (categoria_id),
    INDEX idx_incidente_usuario (usuario_id),
    INDEX idx_incidente_estado_prioridad (estado, prioridad),
    INDEX idx_incidente_prioridad (prioridad),
    INDEX idx_incidente_fecha_creacion (fecha_creacion)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS articulo_conocimiento (
    id         INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    titulo     VARCHAR(200) NOT NULL,
    problema   TEXT NOT NULL,
    sintomas   TEXT NULL,
    causa      TEXT NULL,
    solucion   TEXT NOT NULL,
    fecha      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    estado     ENUM('BORRADOR','PUBLICADO','ARCHIVADO') NOT NULL DEFAULT 'BORRADOR',
    INDEX idx_articulo_estado (estado),
    FULLTEXT INDEX ftx_articulo (titulo, problema, sintomas, causa, solucion)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS consulta_ia (
    id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    incidente_id  INT UNSIGNED NOT NULL,
    pregunta      TEXT NOT NULL,
    fecha         DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    -- Estados RF08: Pendiente / Respondida / Sin resultados / Error
    estado        ENUM('PENDIENTE','RESPONDIDA','SIN_RESULTADOS','ERROR') NOT NULL DEFAULT 'PENDIENTE',
    mensaje_error VARCHAR(500) NULL,
    fecha_actualizacion DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT chk_consulta_pregunta CHECK (CHAR_LENGTH(TRIM(pregunta)) > 0),
    CONSTRAINT fk_consulta_incidente FOREIGN KEY (incidente_id)
        REFERENCES incidente(id) ON UPDATE CASCADE ON DELETE CASCADE,
    INDEX idx_consulta_incidente_fecha (incidente_id, fecha),
    INDEX idx_consulta_estado (estado)
) ENGINE=InnoDB;

-- Una respuesta por consulta (1:1)
CREATE TABLE IF NOT EXISTS respuesta_ia (
    id           INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    consulta_id  INT UNSIGNED NOT NULL,
    respuesta    TEXT NOT NULL,
    fecha        DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_respuesta_consulta UNIQUE (consulta_id),
    CONSTRAINT fk_respuesta_consulta FOREIGN KEY (consulta_id)
        REFERENCES consulta_ia(id) ON UPDATE CASCADE ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS fuente_respuesta (
    id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    respuesta_id  INT UNSIGNED NOT NULL,
    articulo_id   INT UNSIGNED NOT NULL,
    similitud     DECIMAL(5,4) NOT NULL,
    CONSTRAINT uq_fuente_respuesta_articulo UNIQUE (respuesta_id, articulo_id),
    CONSTRAINT fk_fuente_respuesta FOREIGN KEY (respuesta_id)
        REFERENCES respuesta_ia(id) ON UPDATE CASCADE ON DELETE CASCADE,
    CONSTRAINT fk_fuente_articulo FOREIGN KEY (articulo_id)
        REFERENCES articulo_conocimiento(id) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT chk_fuente_similitud CHECK (similitud BETWEEN 0 AND 1),
    INDEX idx_fuente_articulo (articulo_id)
) ENGINE=InnoDB;

-- Una calificación por respuesta (1:1)
CREATE TABLE IF NOT EXISTS calificacion (
    id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    respuesta_id  INT UNSIGNED NOT NULL,
    puntuacion    TINYINT UNSIGNED NOT NULL,
    comentario    VARCHAR(1000) NULL,
    CONSTRAINT uq_calificacion_respuesta UNIQUE (respuesta_id),
    CONSTRAINT fk_calificacion_respuesta FOREIGN KEY (respuesta_id)
        REFERENCES respuesta_ia(id) ON UPDATE CASCADE ON DELETE CASCADE,
    CONSTRAINT chk_calificacion_puntuacion CHECK (puntuacion BETWEEN 1 AND 5)
) ENGINE=InnoDB;
