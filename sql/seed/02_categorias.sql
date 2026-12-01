-- Semilla 02 - Categorias de incidentes (ids fijos: los usa 04_incidentes.sql)
USE sai_ti;
SET NAMES utf8mb4;

INSERT IGNORE INTO categoria (id, nombre, descripcion) VALUES
  (1, 'Software',               'Fallas del sistema operativo, instalaciones, actualizaciones y licencias.'),
  (2, 'Hardware',               'Equipos, periféricos, impresoras y componentes físicos.'),
  (3, 'Conectividad',           'Red cableada, Wi-Fi, VPN e Internet.'),
  (4, 'Aplicaciones',           'Sistemas de negocio: ERP, CRM, nómina y aplicaciones web internas.'),
  (5, 'Servicios informáticos', 'Servidores, almacenamiento, respaldos y servicios compartidos.'),
  (6, 'Correo y colaboración',  'Correo electrónico, calendario, videollamadas y mensajería.'),
  (7, 'Accesos y cuentas',      'Contraseñas, bloqueos de cuenta, permisos y MFA.');
