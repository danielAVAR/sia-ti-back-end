-- =============================================================================
-- Semilla 03 - 30 articulos tecnicos de la base de conocimiento (W-06)
-- Requiere haber ejecutado:
--   1) sql/schema.sql
--   2) sql/migrations/002_articulo_knowledge_fields.sql
--   3) sql/seed/02_categorias.sql (7 categorias oficiales, ids 1-7)
-- Categorias coherentes con incidentes y alineadas 1-a-1 con evaluation-dataset.json.
-- =============================================================================
USE sai_ti;
SET NAMES utf8mb4;

-- Conectividad (categoria_id = 3)
INSERT INTO articulo_conocimiento (titulo, problema, sintomas, causa, solucion, categoria_id, estado, activo, verificado)
SELECT
  'Wi-Fi conectado sin acceso a internet en red corporativa',
  'El equipo se conecta al SSID corporativo pero no logra navegar ni alcanzar servicios de red.',
  'Icono de Wi-Fi con advertencia o mensaje Sin acceso a internet; las paginas web agotan el tiempo de espera.',
  'Concesion DHCP caducada, cache DNS corrupta o perfil inalambrico desactualizado tras cambio de credenciales.',
  '1. Abrir simbolo del sistema y ejecutar ipconfig /release seguido de ipconfig /renew.\n2. Limpiar cache DNS con ipconfig /flushdns.\n3. Verificar puerta de enlace con ipconfig /all y probar ping a la puerta de enlace.\n4. Si persiste, olvidar la red Wi-Fi y volver a conectarse ingresando credenciales corporativas.',
  (SELECT id FROM categoria WHERE nombre = 'Conectividad' LIMIT 1), 'PUBLICADO', 1, 1
WHERE NOT EXISTS (SELECT 1 FROM articulo_conocimiento WHERE titulo = 'Wi-Fi conectado sin acceso a internet en red corporativa');

INSERT INTO articulo_conocimiento (titulo, problema, sintomas, causa, solucion, categoria_id, estado, activo, verificado)
SELECT
  'Asignación de dirección APIPA 169.254.x.x por fallo de DHCP',
  'El equipo conectado por cable Ethernet recibe una direccion IP automatica 169.254.x.x y queda aislado.',
  'ipconfig muestra IPv4 en rango 169.254.x.x sin puerta de enlace predeterminada ni acceso a recursos.',
  'El cliente no recibe respuesta del servidor DHCP por puerto de red sin VLAN asignada, cable danado o adaptador bloqueado.',
  '1. Comprobar que el LED del puerto Ethernet este encendido y probar con otro cable de red certificado.\n2. Deshabilitar y volver a habilitar el adaptador Ethernet en Conexiones de red.\n3. Ejecutar ipconfig /release y ipconfig /renew.\n4. Si continua en 169.254.x.x, reportar el numero de toma de pared a redes para validar VLAN y servicio DHCP.',
  (SELECT id FROM categoria WHERE nombre = 'Conectividad' LIMIT 1), 'PUBLICADO', 1, 1
WHERE NOT EXISTS (SELECT 1 FROM articulo_conocimiento WHERE titulo = 'Asignación de dirección APIPA 169.254.x.x por fallo de DHCP');

INSERT INTO articulo_conocimiento (titulo, problema, sintomas, causa, solucion, categoria_id, estado, activo, verificado)
SELECT
  'Fallo al cargar portal cautivo en red Wi-Fi corporativa o de invitados',
  'Al conectarse a la red de invitados o acceso controlado, el navegador no abre la pantalla de inicio de sesion.',
  'Navegacion bloqueada en todas las pestanas sin redireccion automatica al portal de autenticacion.',
  'Uso de DNS privado/DoH en el navegador, VPN intentando reconectar o cache HSTS en sitios HTTPS.',
  '1. Desactivar temporalmente cualquier cliente VPN activo.\n2. Desactivar DNS seguro/privado en la configuracion del navegador durante la autenticacion.\n3. Abrir una pestana nueva hacia http://neverssl.com o la IP de puerta de enlace para forzar la redireccion.\n4. Completar el registro en el portal y reactivar la VPN si corresponde.',
  (SELECT id FROM categoria WHERE nombre = 'Conectividad' LIMIT 1), 'PUBLICADO', 1, 1
WHERE NOT EXISTS (SELECT 1 FROM articulo_conocimiento WHERE titulo = 'Fallo al cargar portal cautivo en red Wi-Fi corporativa o de invitados');

INSERT INTO articulo_conocimiento (titulo, problema, sintomas, causa, solucion, categoria_id, estado, activo, verificado)
SELECT
  'Desconexiones intermitentes de Wi-Fi por ahorro de energía del adaptador',
  'La conexion inalambrica se cae cada pocos minutos en un unico equipo mientras otros usuarios operan normal.',
  'Cortes breves de red en llamadas y aplicaciones web; el adaptador desaparece o reconecta solo.',
  'Politica de ahorro de energia que suspende la tarjeta Wi-Fi o controlador inalambrico desactualizado.',
  '1. Abrir Administrador de dispositivos > Adaptadores de red > Propiedades del adaptador Wi-Fi.\n2. En Administracion de energia, desmarcar Permitir que el equipo apague este dispositivo para ahorrar energia.\n3. En el plan de energia activo, configurar Adaptador inalambrico en Rendimiento maximo.\n4. Actualizar el controlador del fabricante y reiniciar el equipo.',
  (SELECT id FROM categoria WHERE nombre = 'Conectividad' LIMIT 1), 'PUBLICADO', 1, 1
WHERE NOT EXISTS (SELECT 1 FROM articulo_conocimiento WHERE titulo = 'Desconexiones intermitentes de Wi-Fi por ahorro de energía del adaptador');

-- Aplicaciones (categoria_id = 4) y Software (categoria_id = 1)
INSERT INTO articulo_conocimiento (titulo, problema, sintomas, causa, solucion, categoria_id, estado, activo, verificado)
SELECT
  'Error 500 y expiración de sesión en sistema interno ERP',
  'Al guardar formularios o consultar modulos del ERP corporativo, la aplicacion devuelve HTTP 500 o sesion expirada.',
  'Mensaje de error interno del servidor al enviar datos o redireccion repetida al login tras inactividad.',
  'Token de sesion caducado en el navegador, cookies corruptas tras despliegue reciente o datos invalidos en formulario.',
  '1. Cerrar sesion completamente en el ERP y limpiar cookies y datos del sitio en el navegador.\n2. Cerrar todas las pestanas de la aplicacion, abrir una sesion nueva e iniciar sesion nuevamente.\n3. Verificar que no haya campos con caracteres no soportados antes de guardar.\n4. Si el error 500 persiste, capturar hora exacta y codigo de referencia para escalar a desarrollo.',
  (SELECT id FROM categoria WHERE nombre = 'Aplicaciones' LIMIT 1), 'PUBLICADO', 1, 1
WHERE NOT EXISTS (SELECT 1 FROM articulo_conocimiento WHERE titulo = 'Error 500 y expiración de sesión en sistema interno ERP');

INSERT INTO articulo_conocimiento (titulo, problema, sintomas, causa, solucion, categoria_id, estado, activo, verificado)
SELECT
  'Pantalla en blanco o advertencia de certificado en aplicación web interna',
  'Una aplicacion web corporativa muestra pantalla en blanco o alerta de conexion no privada en Chrome/Edge.',
  'Error NET::ERR_CERT_DATE_INVALID, autoridad emisora desconocida o pagina que no termina de cargar recursos JS.',
  'Reloj del sistema desfasado, cache obsoleta del navegador o ausencia del certificado raiz de la CA interna.',
  '1. Comprobar que la fecha, hora y zona horaria del sistema operativo sean exactas y esten en modo automatico.\n2. Probar la URL en una ventana de incognito para descartar extensiones o cache corrupta.\n3. Borrar cache de imagenes y archivos del navegador.\n4. Si indica certificado no confiable en dominio interno, solicitar instalacion del certificado raiz corporativo.',
  (SELECT id FROM categoria WHERE nombre = 'Aplicaciones' LIMIT 1), 'PUBLICADO', 1, 1
WHERE NOT EXISTS (SELECT 1 FROM articulo_conocimiento WHERE titulo = 'Pantalla en blanco o advertencia de certificado en aplicación web interna');

INSERT INTO articulo_conocimiento (titulo, problema, sintomas, causa, solucion, categoria_id, estado, activo, verificado)
SELECT
  'Bloqueo o cierre inesperado de Microsoft Excel por complementos dañados',
  'Excel deja de responder o se cierra abruptamente al abrir libros con macros o plantillas corporativas.',
  'Ventana congelada con mensaje No responde o reinicio automatico de Excel al cargar un archivo.',
  'Complemento COM incompatible, aceleracion grafica de hardware o cache de usuario de Office danada.',
  '1. Presionar Win+R y ejecutar excel /safe para abrir en modo seguro.\n2. Ir a Archivo > Opciones > Complementos > Administrar complementos COM y deshabilitar los no esenciales.\n3. Probar la apertura del archivo normalmente.\n4. Si el fallo continua, ejecutar Reparacion rapida de Microsoft 365 desde Aplicaciones instaladas.',
  (SELECT id FROM categoria WHERE nombre = 'Software' LIMIT 1), 'PUBLICADO', 1, 1
WHERE NOT EXISTS (SELECT 1 FROM articulo_conocimiento WHERE titulo = 'Bloqueo o cierre inesperado de Microsoft Excel por complementos dañados');

INSERT INTO articulo_conocimiento (titulo, problema, sintomas, causa, solucion, categoria_id, estado, activo, verificado)
SELECT
  'Error de conexión del cliente de escritorio con el servidor de aplicaciones',
  'Una aplicacion instalada localmente tarda en iniciar y muestra error de timeout al contactar el servidor.',
  'Mensaje No se puede establecer conexion con el servidor tras 20-30 segundos de espera.',
  'Tunel VPN desconectado fuera de oficina, regla de proxy local incorrecta o servicio remoto en mantenimiento.',
  '1. Confirmar que el equipo tiene acceso a red corporativa o VPN conectada si trabaja de forma remota.\n2. Verificar la configuracion de proxy en Opciones de Internet y asegurarse de incluir excepciones internas.\n3. Probar conectividad al host y puerto del servidor con Test-NetConnection en PowerShell.\n4. Reiniciar la aplicacion y escalar a soporte de aplicaciones si el puerto no responde.',
  (SELECT id FROM categoria WHERE nombre = 'Aplicaciones' LIMIT 1), 'PUBLICADO', 1, 1
WHERE NOT EXISTS (SELECT 1 FROM articulo_conocimiento WHERE titulo = 'Error de conexión del cliente de escritorio con el servidor de aplicaciones');

-- Hardware (categoria_id = 2)
INSERT INTO articulo_conocimiento (titulo, problema, sintomas, causa, solucion, categoria_id, estado, activo, verificado)
SELECT
  'Sobrecalentamiento y apagado repentino de laptop',
  'El equipo eleva su temperatura excesivamente, acelera el ventilador y se apaga por proteccion termica.',
  'Ruido constante del ventilador, carcasa caliente al tacto y apagados bruscos sin pantalla azul.',
  'Rejillas obstruidas por polvo o uso sobre superficies blandas, o procesos consumiendo 100% de CPU.',
  '1. Colocar la laptop sobre una superficie plana y rigida dejando libres las salidas de aire.\n2. Abrir Administrador de tareas para identificar y cerrar procesos con consumo anormal de CPU.\n3. Actualizar BIOS y controladores de energia mediante la herramienta oficial del fabricante.\n4. Solicitar a soporte tecnico limpieza interna y revision de pasta termica si el problema persiste.',
  (SELECT id FROM categoria WHERE nombre = 'Hardware' LIMIT 1), 'PUBLICADO', 1, 1
WHERE NOT EXISTS (SELECT 1 FROM articulo_conocimiento WHERE titulo = 'Sobrecalentamiento y apagado repentino de laptop');

INSERT INTO articulo_conocimiento (titulo, problema, sintomas, causa, solucion, categoria_id, estado, activo, verificado)
SELECT
  'Monitor externo sin señal por HDMI o estación USB-C',
  'Al conectar un monitor externo por cable HDMI o dock USB-C, la pantalla secundaria permanece negra.',
  'El monitor muestra Sin senal o entra en modo espera; Windows no detecta la segunda pantalla.',
  'Fuente de entrada equivocada en el monitor, modo de proyeccion solo pantalla de PC, cable flojo o driver de video/dock.',
  '1. Verificar que el monitor tenga seleccionada la entrada correcta (HDMI, DisplayPort o USB-C) y cable firme.\n2. Presionar Win+P y seleccionar Ampliar o Duplicar.\n3. Probar conectando el cable directamente al puerto del equipo para descartar la estacion USB-C.\n4. Reinstalar o actualizar el controlador grafico y el firmware del dock.',
  (SELECT id FROM categoria WHERE nombre = 'Hardware' LIMIT 1), 'PUBLICADO', 1, 1
WHERE NOT EXISTS (SELECT 1 FROM articulo_conocimiento WHERE titulo = 'Monitor externo sin señal por HDMI o estación USB-C');

INSERT INTO articulo_conocimiento (titulo, problema, sintomas, causa, solucion, categoria_id, estado, activo, verificado)
SELECT
  'Batería conectada sin cargar o cargador no reconocido',
  'El indicador de bateria muestra Conectado y sin cargarse y el porcentaje desciende o permanece fijo.',
  'Icono de bateria estatico pese a estar enchufado; advertencia de adaptador de corriente insuficiente.',
  'Cargador de menor vataje al requerido, falso contacto en toma/puerto USB-C o controlador ACPI bloqueado.',
  '1. Probar en otro tomacorriente de pared evitando regletas sobrecargadas y confirmar uso del cargador original.\n2. Desconectar el cargador, apagar el equipo y mantener pulsado el boton de encendido 15 segundos (reinicio electrico).\n3. Reconectar el cargador y verificar si el LED de carga enciende.\n4. Ejecutar reporte de bateria (powercfg /batteryreport) y solicitar reemplazo si la capacidad es critica.',
  (SELECT id FROM categoria WHERE nombre = 'Hardware' LIMIT 1), 'PUBLICADO', 1, 1
WHERE NOT EXISTS (SELECT 1 FROM articulo_conocimiento WHERE titulo = 'Batería conectada sin cargar o cargador no reconocido');

INSERT INTO articulo_conocimiento (titulo, problema, sintomas, causa, solucion, categoria_id, estado, activo, verificado)
SELECT
  'Lentitud severa por disco al 100% o almacenamiento casi lleno',
  'El sistema tarda varios minutos en abrir programas y el uso de disco permanece fijo en 100%.',
  'Congelamientos continuos del cursor, ventanas que no responden y menos de 5% de espacio libre en C:.',
  'Saturacion de escritura por espacio insuficiente en disco, indexacion intensa o fallo fisico incipiente de la unidad.',
  '1. Revisar espacio libre en disco y liberar temporales, papelera y descargas hasta mantener al menos 15% libre.\n2. Identificar en Administrador de tareas > Rendimiento que proceso genera mayor lectura/escritura.\n3. Reiniciar el equipo tras liberar espacio y comprobar si el uso de disco se normaliza.\n4. Si persiste en 100%, ejecutar diagnostico SMART del disco y respaldar informacion de inmediato.',
  (SELECT id FROM categoria WHERE nombre = 'Hardware' LIMIT 1), 'PUBLICADO', 1, 1
WHERE NOT EXISTS (SELECT 1 FROM articulo_conocimiento WHERE titulo = 'Lentitud severa por disco al 100% o almacenamiento casi lleno');

-- Correo y colaboracion (categoria_id = 6) y Accesos y cuentas (categoria_id = 7)
INSERT INTO articulo_conocimiento (titulo, problema, sintomas, causa, solucion, categoria_id, estado, activo, verificado)
SELECT
  'Outlook no sincroniza correos ni envía mensajes pendientes',
  'Los correos nuevos no llegan al cliente Outlook y los enviados permanecen atascados en Bandeja de salida.',
  'Barra inferior muestra Trabajar sin conexion, Desconectado o Actualizando carpeta de forma indefinida.',
  'Modo sin conexion activado accidentalmente, perfil de Outlook o cache OST danada.',
  '1. En la pestana Enviar y recibir de Outlook, comprobar que Trabajar sin conexion no este activado.\n2. Verificar conectividad y confirmar si el correo web (OWA) funciona correctamente.\n3. Cerrar Outlook, abrir Panel de control > Mail y crear un perfil nuevo para regenerar el archivo OST.\n4. Esperar la sincronizacion inicial y validar envio de un correo de prueba.',
  (SELECT id FROM categoria WHERE nombre = 'Correo y colaboración' LIMIT 1), 'PUBLICADO', 1, 1
WHERE NOT EXISTS (SELECT 1 FROM articulo_conocimiento WHERE titulo = 'Outlook no sincroniza correos ni envía mensajes pendientes');

INSERT INTO articulo_conocimiento (titulo, problema, sintomas, causa, solucion, categoria_id, estado, activo, verificado)
SELECT
  'Buzón de correo lleno por cuota de almacenamiento excedida',
  'El usuario no puede enviar correos y recibe rebotes indicando que su buzon alcanzo la capacidad maxima.',
  'Alerta Su buzon esta lleno y mensajes entrantes devueltos al remitente por falta de espacio.',
  'Acumulacion de mensajes con adjuntos pesados en Bandeja de entrada, Enviados y Elementos eliminados.',
  '1. Vaciar permanentemente las carpetas Elementos eliminados y Correo no deseado.\n2. Ordenar Elementos enviados y Bandeja por tamano para eliminar o respaldar adjuntos antiguos.\n3. Activar el archivo en linea o mover correos historicos al archivo corporativo.\n4. Esperar hasta 15 minutos para que el servidor actualice la cuota y probar un envio.',
  (SELECT id FROM categoria WHERE nombre = 'Correo y colaboración' LIMIT 1), 'PUBLICADO', 1, 1
WHERE NOT EXISTS (SELECT 1 FROM articulo_conocimiento WHERE titulo = 'Buzón de correo lleno por cuota de almacenamiento excedida');

INSERT INTO articulo_conocimiento (titulo, problema, sintomas, causa, solucion, categoria_id, estado, activo, verificado)
SELECT
  'Bucle de contraseña y fallo de autenticación MFA en cliente de correo',
  'El cliente de correo solicita credenciales repetidamente y no completa la verificacion en dos pasos.',
  'Ventana emergente de inicio de sesion que vuelve a aparecer o codigo MFA rechazado.',
  'Token de sesion en cache expirado tras cambio de contrasena o desfase horario del telefono/equipo.',
  '1. Abrir Administrador de credenciales de Windows y eliminar credenciales antiguas de MicrosoftOffice/Outlook.\n2. Sincronizar la fecha y hora tanto en la computadora como en la app Authenticator del telefono.\n3. Cerrar sesion en aplicaciones de Office y volver a iniciar autenticando con MFA.\n4. Si el dispositivo MFA cambio, solicitar a TI reinicio de metodos de autenticacion.',
  (SELECT id FROM categoria WHERE nombre = 'Accesos y cuentas' LIMIT 1), 'PUBLICADO', 1, 1
WHERE NOT EXISTS (SELECT 1 FROM articulo_conocimiento WHERE titulo = 'Bucle de contraseña y fallo de autenticación MFA en cliente de correo');

INSERT INTO articulo_conocimiento (titulo, problema, sintomas, causa, solucion, categoria_id, estado, activo, verificado)
SELECT
  'Rechazo de correos por tamaño máximo o extensión bloqueada de adjuntos',
  'Los correos con archivos grandes o ciertos formatos son rechazados por el servidor de correo.',
  'Rebote con codigo 552 size limit exceeded o bloqueo por archivo potencialmente peligroso (.exe, .bat, .js).',
  'Politica de seguridad y limite de tamano de adjuntos (tipicamente 25 MB) en la puerta de enlace de correo.',
  '1. Confirmar que el tamano total del correo con adjuntos codificados no supere el limite permitido.\n2. No adjuntar ejecutables ni scripts; utilizar la nube corporativa (OneDrive/SharePoint) para compartir archivos pesados.\n3. Generar enlace con permisos especificos para los destinatarios.\n4. Pegar el enlace en el cuerpo del correo y reenviar sin el archivo adjunto.',
  (SELECT id FROM categoria WHERE nombre = 'Correo y colaboración' LIMIT 1), 'PUBLICADO', 1, 1
WHERE NOT EXISTS (SELECT 1 FROM articulo_conocimiento WHERE titulo = 'Rechazo de correos por tamaño máximo o extensión bloqueada de adjuntos');

-- VPN en Conectividad (categoria_id = 3)
INSERT INTO articulo_conocimiento (titulo, problema, sintomas, causa, solucion, categoria_id, estado, activo, verificado)
SELECT
  'Error 809 al conectar a la VPN corporativa',
  'Al iniciar la conexion VPN L2TP/IPsec, el cliente se detiene y muestra el error 809.',
  'Mensaje Error 809: No se pudo establecer la conexion de red porque el servidor remoto no responde.',
  'Router domestico, red publica o firewall bloqueando los puertos UDP 500 y 4500 requeridos por IPsec/NAT-T.',
  '1. Verificar acceso a internet navegando a un sitio externo.\n2. Probar desde otra red (ej. punto de acceso movil) para confirmar si el router local bloquea IPsec.\n3. Revisar que el cliente VPN y firewall local permitan trafico saliente UDP 500 y UDP 4500.\n4. En Windows, validar clave AssumeUDPEncapsulationContextOnSendRule si el equipo esta detras de NAT.',
  (SELECT id FROM categoria WHERE nombre = 'Conectividad' LIMIT 1), 'PUBLICADO', 1, 1
WHERE NOT EXISTS (SELECT 1 FROM articulo_conocimiento WHERE titulo = 'Error 809 al conectar a la VPN corporativa');

INSERT INTO articulo_conocimiento (titulo, problema, sintomas, causa, solucion, categoria_id, estado, activo, verificado)
SELECT
  'VPN conectada sin resolución de nombres internos (fallo de DNS)',
  'El tunel VPN figura conectado pero los sistemas internos solo responden por direccion IP y no por nombre.',
  'ping servidor.interno falla con Host desconocido mientras ping a la IP privada si responde.',
  'El adaptador VPN no registro los servidores DNS internos o tiene menor prioridad que el Wi-Fi local.',
  '1. Ejecutar ipconfig /all y comprobar que la interfaz VPN tenga asignado el DNS corporativo.\n2. Limpiar cache DNS con ipconfig /flushdns.\n3. Verificar en propiedades IPv4 del adaptador VPN la metrica de interfaz y sufijos DNS.\n4. Reconectar la VPN como administrador o solicitar actualizacion del perfil de cliente VPN.',
  (SELECT id FROM categoria WHERE nombre = 'Conectividad' LIMIT 1), 'PUBLICADO', 1, 1
WHERE NOT EXISTS (SELECT 1 FROM articulo_conocimiento WHERE titulo = 'VPN conectada sin resolución de nombres internos (fallo de DNS)');

INSERT INTO articulo_conocimiento (titulo, problema, sintomas, causa, solucion, categoria_id, estado, activo, verificado)
SELECT
  'Rechazo de acceso VPN por certificado expirado o token MFA desincronizado',
  'El portal o cliente VPN rechaza la autenticacion indicando certificado caducado o codigo OTP invalido.',
  'Error de autenticacion inmediata al ingresar usuario, contrasena y token.',
  'Certificado cliente vencido o desfase de reloj mayor a 30 segundos en el dispositivo generador del token.',
  '1. Sincronizar automaticamente la hora del dispositivo movil y de la computadora.\n2. Reintentar con un codigo TOTP recien generado antes de que expire el contador.\n3. Verificar vigencia del certificado VPN en el almacen local o perfil del cliente.\n4. Si el certificado expiro o el token sigue fallando, solicitar renovacion de perfil VPN a TI.',
  (SELECT id FROM categoria WHERE nombre = 'Conectividad' LIMIT 1), 'PUBLICADO', 1, 1
WHERE NOT EXISTS (SELECT 1 FROM articulo_conocimiento WHERE titulo = 'Rechazo de acceso VPN por certificado expirado o token MFA desincronizado');

INSERT INTO articulo_conocimiento (titulo, problema, sintomas, causa, solucion, categoria_id, estado, activo, verificado)
SELECT
  'Desconexiones frecuentes de VPN por suspensión o cambio de red',
  'La sesion VPN se interrumpe constantemente obligando a reautenticarse varias veces al dia.',
  'Caida del tunel al bloquear la pantalla, suspender el equipo o alternar entre Wi-Fi 2.4/5 GHz.',
  'Suspension de red en modo ahorro de energia o roaming agresivo que cambia la IP publica de origen.',
  '1. Ajustar las opciones de energia para evitar suspension inmediata mientras el equipo este conectado a corriente.\n2. Desactivar cambio automatico entre redes Wi-Fi cercanas durante sesiones de trabajo.\n3. Conectar preferentemente por cable Ethernet o banda estable de 5 GHz.\n4. Tras reactivar el equipo de suspension, cerrar y volver a abrir el tunel VPN.',
  (SELECT id FROM categoria WHERE nombre = 'Conectividad' LIMIT 1), 'PUBLICADO', 1, 1
WHERE NOT EXISTS (SELECT 1 FROM articulo_conocimiento WHERE titulo = 'Desconexiones frecuentes de VPN por suspensión o cambio de red');

-- Impresoras en Hardware (categoria_id = 2)
INSERT INTO articulo_conocimiento (titulo, problema, sintomas, causa, solucion, categoria_id, estado, activo, verificado)
SELECT
  'Impresora de red en estado Sin conexión con cola de impresión atascada',
  'La impresora compartida aparece como Sin conexion en Windows y acumula trabajos sin imprimir.',
  'Estado Sin conexion en Panel de impresoras y documentos en espera indefinida.',
  'Modo Usar impresora sin conexion habilitado, documento corrupto bloqueando la cola o equipo impresor en reposo.',
  '1. Comprobar que la impresora este encendida, sin alertas en pantalla y conectada a la red.\n2. Abrir la cola de impresion y cancelar todos los documentos pendientes.\n3. En el menu Impresora, desmarcar la opcion Usar impresora sin conexion.\n4. Enviar una pagina de prueba para confirmar que vuelve a estado Listo.',
  (SELECT id FROM categoria WHERE nombre = 'Hardware' LIMIT 1), 'PUBLICADO', 1, 1
WHERE NOT EXISTS (SELECT 1 FROM articulo_conocimiento WHERE titulo = 'Impresora de red en estado Sin conexión con cola de impresión atascada');

INSERT INTO articulo_conocimiento (titulo, problema, sintomas, causa, solucion, categoria_id, estado, activo, verificado)
SELECT
  'Cola de impresión bloqueada por servicio Print Spooler detenido',
  'Ningun documento logra enviarse o eliminarse de la cola de impresion local.',
  'La ventana de impresoras no responde, los trabajos quedan en Eliminando o desaparecen las impresoras.',
  'El servicio Cola de impresion (Spooler) se detuvo por un archivo temporal corrupto en spool\\PRINTERS.',
  '1. Abrir services.msc como administrador, localizar Cola de impresion (Print Spooler) y detener el servicio.\n2. Navegar a C:\\Windows\\System32\\spool\\PRINTERS y eliminar los archivos temporales retenidos.\n3. Iniciar nuevamente el servicio Cola de impresion.\n4. Volver a enviar el documento desde la aplicacion.',
  (SELECT id FROM categoria WHERE nombre = 'Hardware' LIMIT 1), 'PUBLICADO', 1, 1
WHERE NOT EXISTS (SELECT 1 FROM articulo_conocimiento WHERE titulo = 'Cola de impresión bloqueada por servicio Print Spooler detenido');

INSERT INTO articulo_conocimiento (titulo, problema, sintomas, causa, solucion, categoria_id, estado, activo, verificado)
SELECT
  'Error persistente de atasco de papel o tóner en equipo multifuncional',
  'El equipo multifuncional continua marcando atasco de papel o error de toner tras retirar la hoja visible.',
  'LED rojo parpadeante y bloqueo del panel indicando revisar bandeja o compuerta trasera.',
  'Pequeno fragmento de papel obstruyendo un sensor optico o cartucho de toner mal asentado.',
  '1. Apagar el equipo de forma segura y abrir compuerta frontal, trasera y bandejas de alimentacion.\n2. Revisar con linterna si quedo un resto de papel en los rodillos y retirarlo suavemente sin danar sensores.\n3. Extraer y volver a insertar el cartucho de toner hasta escuchar el clic de ajuste.\n4. Cerrar todas las tapas firmemente, encender y verificar calibracion.',
  (SELECT id FROM categoria WHERE nombre = 'Hardware' LIMIT 1), 'PUBLICADO', 1, 1
WHERE NOT EXISTS (SELECT 1 FROM articulo_conocimiento WHERE titulo = 'Error persistente de atasco de papel o tóner en equipo multifuncional');

INSERT INTO articulo_conocimiento (titulo, problema, sintomas, causa, solucion, categoria_id, estado, activo, verificado)
SELECT
  'Impresora de red inaccesible tras cambio de dirección IP',
  'Ningun equipo de un area puede imprimir en una impresora de red desde un reinicio electrico o cambio de router.',
  'Error al imprimir en todos los puestos; ping a la IP configurada en el puerto TCP/IP no responde.',
  'La impresora tenia IP dinamica por DHCP y recibio una nueva direccion IP tras reiniciarse.',
  '1. Imprimir la pagina de configuracion de red desde el panel fisico de la impresora para obtener su IP actual.\n2. Actualizar el puerto TCP/IP en los equipos o en el servidor de impresion con la nueva IP.\n3. Solicitar a redes configurar una reserva DHCP o IP estatica fuera del rango dinamico.\n4. Confirmar impresion de prueba desde al menos dos equipos.',
  (SELECT id FROM categoria WHERE nombre = 'Hardware' LIMIT 1), 'PUBLICADO', 1, 1
WHERE NOT EXISTS (SELECT 1 FROM articulo_conocimiento WHERE titulo = 'Impresora de red inaccesible tras cambio de dirección IP');

-- Sistemas operativos en Software (categoria_id = 1) y Accesos y cuentas (categoria_id = 7)
INSERT INTO articulo_conocimiento (titulo, problema, sintomas, causa, solucion, categoria_id, estado, activo, verificado)
SELECT
  'Bucle de reinicio o bloqueo de Windows Update tras actualización',
  'Despues de instalar una actualizacion, Windows no completa el arranque y reinicia repetidamente.',
  'Pantalla Trabajando en las actualizaciones al mismo porcentaje o error de arranque automatico.',
  'Paquete de actualizacion corrupto o incompatibilidad con un controlador del sistema.',
  '1. Forzar el ingreso al Entorno de recuperacion de Windows (WinRE) reiniciando 3 veces al aparecer el logo.\n2. Ir a Solucionar problemas > Opciones avanzadas > Desinstalar actualizaciones.\n3. Desinstalar la ultima actualizacion de calidad reciente.\n4. Al recuperar acceso, ejecutar sfc /scannow y DISM /Online /Cleanup-Image /RestoreHealth antes de reintentar.',
  (SELECT id FROM categoria WHERE nombre = 'Software' LIMIT 1), 'PUBLICADO', 1, 1
WHERE NOT EXISTS (SELECT 1 FROM articulo_conocimiento WHERE titulo = 'Bucle de reinicio o bloqueo de Windows Update tras actualización');

INSERT INTO articulo_conocimiento (titulo, problema, sintomas, causa, solucion, categoria_id, estado, activo, verificado)
SELECT
  'Inicio de sesión con perfil temporal de usuario en Windows',
  'Al iniciar sesion, el escritorio aparece vacio sin archivos ni configuraciones habituales del usuario.',
  'Notificacion Ha iniciado sesion con un perfil temporal y cambios que se pierden al reiniciar.',
  'Bloqueo o corrupcion en la carga del perfil local NTUSER.DAT o entrada duplicada .bak en el registro.',
  '1. No guardar documentos definitivos mientras se encuentre en el perfil temporal.\n2. Reiniciar completamente el equipo (no solo cerrar sesion) y probar un nuevo inicio de sesion.\n3. Si persiste, soporte TI debe revisar ProfileList en el Registro de Windows y verificar integridad de C:\\Users.\n4. Restaurar perfil valido o migrar datos desde la carpeta original respaldada.',
  (SELECT id FROM categoria WHERE nombre = 'Software' LIMIT 1), 'PUBLICADO', 1, 1
WHERE NOT EXISTS (SELECT 1 FROM articulo_conocimiento WHERE titulo = 'Inicio de sesión con perfil temporal de usuario en Windows');

INSERT INTO articulo_conocimiento (titulo, problema, sintomas, causa, solucion, categoria_id, estado, activo, verificado)
SELECT
  'Bloqueo de cuenta corporativa por intentos fallidos de contraseña',
  'El usuario recibe aviso de cuenta bloqueada y no puede iniciar sesion en Windows ni servicios corporativos.',
  'Mensaje La cuenta a la que hace referencia esta bloqueada actualmente y no se puede iniciar sesion.',
  'Multiples intentos fallidos o sesion abierta en otro equipo/telefono con la contrasena anterior.',
  '1. Esperar el periodo automatico de desbloqueo o contactar a Mesa de Ayuda para desbloqueo inmediato tras validar identidad.\n2. Cerrar sesion en dispositivos secundarios (celular, correo movil, sesiones RDP) y actualizar la contrasena guardada.\n3. Eliminar entradas viejas en el Administrador de credenciales de Windows.\n4. Iniciar sesion con la contrasena vigente y confirmar que no se vuelva a bloquear.',
  (SELECT id FROM categoria WHERE nombre = 'Accesos y cuentas' LIMIT 1), 'PUBLICADO', 1, 1
WHERE NOT EXISTS (SELECT 1 FROM articulo_conocimiento WHERE titulo = 'Bloqueo de cuenta corporativa por intentos fallidos de contraseña');

-- Servicios informaticos (categoria_id = 5) y Conectividad (categoria_id = 3)
INSERT INTO articulo_conocimiento (titulo, problema, sintomas, causa, solucion, categoria_id, estado, activo, verificado)
SELECT
  'Fallo de acceso a carpetas compartidas SMB o resolución DNS interna',
  'El usuario no logra abrir recursos compartidos en red mediante ruta UNC \\\\servidor\\carpeta.',
  'Windows indica que no encuentra la ruta de red o solicita credenciales sin aceptar el acceso.',
  'Fallo en resolucion DNS del servidor, perfil de red clasificado como Publico o falta de permisos en la carpeta.',
  '1. Verificar que el equipo este en red corporativa o con VPN activa.\n2. Probar resolucion de nombre con nslookup servidor y conectividad al puerto 445.\n3. Comprobar que el perfil de red en Windows este como Red privada/Dominio y ejecutar ipconfig /flushdns.\n4. Si responde por IP pero falla por permisos, validar pertenencia del usuario al grupo de seguridad del recurso.',
  (SELECT id FROM categoria WHERE nombre = 'Servicios informáticos' LIMIT 1), 'PUBLICADO', 1, 1
WHERE NOT EXISTS (SELECT 1 FROM articulo_conocimiento WHERE titulo = 'Fallo de acceso a carpetas compartidas SMB o resolución DNS interna');

INSERT INTO articulo_conocimiento (titulo, problema, sintomas, causa, solucion, categoria_id, estado, activo, verificado)
SELECT
  'Pérdida de paquetes y latencia alta en la red corporativa',
  'La transferencia de archivos y aplicaciones internas presentan lentitud extrema y microcortes.',
  'ping -t muestra tiempos superiores a 150 ms y mensajes Tiempo de espera agotado para esta solicitud.',
  'Cable de red danado, interferencia Wi-Fi, saturacion de enlace o bucle/puerto degradado en switch.',
  '1. Ejecutar ping -n 30 a la puerta de enlace y al servidor destino para medir porcentaje de perdida.\n2. Ejecutar tracert hacia el destino para identificar en que salto inicia la latencia.\n3. Si ocurre por Wi-Fi, probar conectado por cable Ethernet para descartar interferencia local.\n4. Adjuntar salidas de ping y tracert al ticket para revision de infraestructura de red.',
  (SELECT id FROM categoria WHERE nombre = 'Conectividad' LIMIT 1), 'PUBLICADO', 1, 1
WHERE NOT EXISTS (SELECT 1 FROM articulo_conocimiento WHERE titulo = 'Pérdida de paquetes y latencia alta en la red corporativa');

INSERT INTO articulo_conocimiento (titulo, problema, sintomas, causa, solucion, categoria_id, estado, activo, verificado)
SELECT
  'Bloqueo de tráfico hacia servicios corporativos por firewall local o proxy',
  'Una herramienta o servicio no logra comunicarse con su API externa o puerto especifico desde el equipo.',
  'Error Connection refused, reset o timeout unicamente en la red corporativa o equipo gestionado.',
  'Regla restrictiva en firewall local, configuracion de proxy desactualizada o puerto bloqueado en firewall perimetral.',
  '1. Probar conectividad al host y puerto exacto usando Test-NetConnection -ComputerName host -Port puerto.\n2. Revisar variables de entorno HTTP_PROXY/HTTPS_PROXY y configuracion de proxy del sistema.\n3. Verificar reglas salientes del firewall local para la aplicacion.\n4. Si el destino es legitimo de negocio, solicitar apertura de puerto o excepcion en proxy mediante ticket.',
  (SELECT id FROM categoria WHERE nombre = 'Conectividad' LIMIT 1), 'PUBLICADO', 1, 1
WHERE NOT EXISTS (SELECT 1 FROM articulo_conocimiento WHERE titulo = 'Bloqueo de tráfico hacia servicios corporativos por firewall local o proxy');


-- =============================================================================
-- Articulos no elegibles para prueba funcional #6 (estado inactivo / sin verificar)
-- =============================================================================

INSERT INTO articulo_conocimiento (titulo, problema, sintomas, causa, solucion, categoria_id, estado, activo, verificado)
SELECT
  'Configuración legacy de cliente VPN PPTP en Windows 7',
  'Guia historica para configurar tunel PPTP en equipos legacy fuera de soporte corporativo.',
  'Fallo de autenticacion MS-CHAPv2 y desconexiones en clientes PPTP antiguos.',
  'Protocolo PPTP deprecado por politicas de seguridad y reemplazado por IKEv2/SSL VPN.',
  '1. No habilitar conexiones PPTP en equipos corporativos actuales.\n2. Migrar al cliente VPN SSL oficial vigente siguiendo el manual de Conectividad.\n3. Solicitar baja de perfil legacy al area de Seguridad Informatica.',
  (SELECT id FROM categoria WHERE nombre = 'Conectividad' LIMIT 1), 'ARCHIVADO', 0, 1
WHERE NOT EXISTS (SELECT 1 FROM articulo_conocimiento WHERE titulo = 'Configuración legacy de cliente VPN PPTP en Windows 7');

INSERT INTO articulo_conocimiento (titulo, problema, sintomas, causa, solucion, categoria_id, estado, activo, verificado)
SELECT
  'Solución preliminar para lentitud en módulo de reportes ERP',
  'Los reportes mensuales de ventas tardan mas de cinco minutos en generar vista previa.',
  'Pantalla de carga prolongada y advertencia de tiempo de espera en consultas extensas del ERP.',
  'Consulta sin filtros de rango de fechas o indice pendiente de validacion por el equipo de Aplicaciones.',
  '1. Acotar el rango de fechas del reporte a periodos no mayores a 30 dias.\n2. Exportar en segundo plano cuando el volumen supere 10,000 registros.\n3. Validar con soporte de Aplicaciones antes de publicar este articulo.',
  (SELECT id FROM categoria WHERE nombre = 'Aplicaciones' LIMIT 1), 'BORRADOR', 1, 0
WHERE NOT EXISTS (SELECT 1 FROM articulo_conocimiento WHERE titulo = 'Solución preliminar para lentitud en módulo de reportes ERP');

INSERT INTO articulo_conocimiento (titulo, problema, sintomas, causa, solucion, categoria_id, estado, activo, verificado)
SELECT
  'Procedimiento obsoleto de respaldo manual en discos ópticos',
  'Instructivo antiguo para grabar copias de seguridad locales en unidades DVD.',
  'El software de grabacion indica error de medio o unidad no detectada en equipos recientes.',
  'Politica reemplazada por respaldo automatico en almacenamiento corporativo en la nube.',
  '1. Descontinuar respaldos locales en discos opticos.\n2. Utilizar la carpeta sincronizada corporativa asignada por Servicios Informaticos.\n3. Confirmar politica vigente de retencion antes de archivar informacion historica.',
  (SELECT id FROM categoria WHERE nombre = 'Servicios informáticos' LIMIT 1), 'ARCHIVADO', 0, 0
WHERE NOT EXISTS (SELECT 1 FROM articulo_conocimiento WHERE titulo = 'Procedimiento obsoleto de respaldo manual en discos ópticos');

INSERT INTO articulo_conocimiento (titulo, problema, sintomas, causa, solucion, categoria_id, estado, activo, verificado)
SELECT
  'Borrador de guía para configuración manual de correo POP3',
  'Notas preliminares para clientes de correo que aun intentan conectarse mediante POP3.',
  'El cliente solicita puerto 110 sin cifrado y no sincroniza carpetas enviadas ni calendario.',
  'Configuracion heredada pendiente de validacion tecnica; el estandar corporativo exige Exchange/IMAP seguro.',
  '1. Verificar que la cuenta tenga habilitado acceso autenticado moderno.\n2. Configurar el perfil con protocolo corporativo cifrado en lugar de POP3.\n3. Escalar a Correo y Colaboracion para aprobacion final de la guia.',
  (SELECT id FROM categoria WHERE nombre = 'Correo y colaboración' LIMIT 1), 'BORRADOR', 1, 0
WHERE NOT EXISTS (SELECT 1 FROM articulo_conocimiento WHERE titulo = 'Borrador de guía para configuración manual de correo POP3');
