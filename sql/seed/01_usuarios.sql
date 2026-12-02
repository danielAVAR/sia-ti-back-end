-- Semilla 01 - Usuarios solicitantes (ids fijos: los usa 04_incidentes.sql)
-- Idempotente: INSERT IGNORE no duplica si se ejecuta dos veces.
USE sai_ti;
SET NAMES utf8mb4;

INSERT IGNORE INTO usuario (id, nombre, correo, area) VALUES
  (1,  'Ana López',         'ana.lopez@empresa.local',         'Finanzas'),
  (2,  'Carlos Méndez',     'carlos.mendez@empresa.local',     'Finanzas'),
  (3,  'María Fernández',   'maria.fernandez@empresa.local',   'Recursos Humanos'),
  (4,  'José Ramírez',      'jose.ramirez@empresa.local',      'Recursos Humanos'),
  (5,  'Lucía Herrera',     'lucia.herrera@empresa.local',     'Ventas'),
  (6,  'Diego Castillo',    'diego.castillo@empresa.local',    'Ventas'),
  (7,  'Sofía Morales',     'sofia.morales@empresa.local',     'Ventas'),
  (8,  'Andrés Pérez',      'andres.perez@empresa.local',      'Operaciones'),
  (9,  'Valeria Gómez',     'valeria.gomez@empresa.local',     'Operaciones'),
  (10, 'Ricardo Díaz',      'ricardo.diaz@empresa.local',      'Operaciones'),
  (11, 'Gabriela Ruiz',     'gabriela.ruiz@empresa.local',     'Legal'),
  (12, 'Fernando Torres',   'fernando.torres@empresa.local',   'Marketing'),
  (13, 'Paola Vásquez',     'paola.vasquez@empresa.local',     'Marketing'),
  (14, 'Miguel Ángel Cruz', 'miguel.cruz@empresa.local',       'Tecnología'),
  (15, 'Daniela Ortiz',     'daniela.ortiz@empresa.local',     'Dirección');
