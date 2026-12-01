#!/usr/bin/env node
// =============================================================================
// Generador reproducible de incidentes sinteticos (D-07)
//
//   node scripts/generate-incidents-seed.js [--count 160] [--seed 2026]
//        [--start 2026-06-01] [--end 2026-11-30] [--out sql/seed/04_incidentes.sql]
//
// Misma semilla + mismos parametros = mismo archivo SQL (PRNG mulberry32,
// sin Date.now()). Depende de los ids fijos de 01_usuarios.sql y 02_categorias.sql.
// Ver sql/seed/README.md para la explicacion de la distribucion.
// =============================================================================
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import mysql from 'mysql2';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

// ---------- parametros --------------------------------------------------------
function arg(name, fallback) {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
}
const COUNT = Number(arg('count', 160));
const SEED = Number(arg('seed', 2026));
const START = arg('start', '2026-06-01');
const END = arg('end', '2026-11-30'); // "hoy" de la simulacion: nada se resuelve despues
const OUT = resolve(ROOT, arg('out', 'sql/seed/04_incidentes.sql'));
const TOTAL_USUARIOS = 15; // ver 01_usuarios.sql

if (!Number.isInteger(COUNT) || COUNT < 150) {
  console.error('--count debe ser un entero >= 150 (requisito: 150+ incidentes)');
  process.exit(1);
}

// ---------- PRNG reproducible -------------------------------------------------
function mulberry32(a) {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(SEED);
const between = (min, max) => min + rand() * (max - min);
const int = (min, max) => Math.floor(between(min, max + 1));
const pick = (arr) => arr[Math.floor(rand() * arr.length)];
function weighted(entries) {
  const total = entries.reduce((s, [, w]) => s + w, 0);
  let r = rand() * total;
  for (const [value, w] of entries) {
    if ((r -= w) < 0) return value;
  }
  return entries[entries.length - 1][0];
}

// ---------- fechas (todo en UTC para no depender de la zona horaria) ----------
const DAY = 86400000;
const HOUR = 3600000;
const toMs = (ymd) => Date.parse(`${ymd}T00:00:00Z`);
const fmt = (ms) => new Date(ms).toISOString().slice(0, 19).replace('T', ' ');
const START_MS = toMs(START);
const END_MS = toMs(END) + DAY - 1000; // fin del dia END
if (!(START_MS < END_MS)) {
  console.error('--start debe ser anterior a --end');
  process.exit(1);
}

// ---------- catalogo ----------------------------------------------------------
// [categoria_id, peso de ocurrencia, multiplicador de tiempo de resolucion]
const CATEGORIAS = {
  1: { nombre: 'Software', peso: 20, factor: 1.0 },
  2: { nombre: 'Hardware', peso: 15, factor: 1.6 },
  3: { nombre: 'Conectividad', peso: 24, factor: 0.8 },
  4: { nombre: 'Aplicaciones', peso: 17, factor: 1.2 },
  5: { nombre: 'Servicios informáticos', peso: 8, factor: 1.4 },
  6: { nombre: 'Correo y colaboración', peso: 9, factor: 0.9 },
  7: { nombre: 'Accesos y cuentas', peso: 7, factor: 0.4 },
};

const PLANTILLAS = {
  1: [
    ['Windows no inicia después de actualización', 'Tras la actualización automática de anoche el equipo queda en pantalla negra con el cursor y no llega al escritorio.'],
    ['Office solicita activación de licencia', 'Word y Excel muestran "Producto sin licencia" y bloquean la edición de documentos.'],
    ['Antivirus bloquea programa de contabilidad', 'El antivirus pone en cuarentena el ejecutable del sistema contable al abrirlo.'],
    ['Equipo muy lento al iniciar sesión', 'El inicio de sesión tarda más de 10 minutos y el disco permanece al 100 % de uso.'],
    ['Error al instalar controlador de escáner', 'La instalación del controlador falla con código 0x80070005 (acceso denegado).'],
    ['Actualización de Windows falla repetidamente', 'La actualización acumulativa se descarga pero se revierte en cada reinicio.'],
  ],
  2: [
    ['Impresora no imprime desde la red', 'La impresora del área aparece en línea pero los trabajos quedan en cola sin imprimir.'],
    ['Monitor sin señal', 'El monitor se enciende pero muestra "No signal" aunque el cable está conectado.'],
    ['Laptop no carga la batería', 'El cargador está conectado pero el indicador no enciende y la batería baja de nivel.'],
    ['Teclado con teclas que no responden', 'Varias teclas de la fila superior no responden en el teclado USB.'],
    ['Equipo se apaga solo', 'El equipo de escritorio se apaga sin aviso después de unos 20 minutos de uso; el ventilador hace ruido.'],
    ['Atasco de papel recurrente en impresora', 'La impresora multifuncional atasca el papel en la bandeja 2 en cada trabajo.'],
  ],
  3: [
    ['Sin conexión a Internet en el piso', 'Ningún equipo del piso navega desde las 8:00; el switch del rack muestra luces en ámbar.'],
    ['Wi-Fi corporativo se desconecta', 'La red Wi-Fi corporativa se desconecta cada pocos minutos en la sala de reuniones.'],
    ['VPN no conecta desde casa', 'El cliente VPN queda en "Conectando..." y luego muestra tiempo de espera agotado.'],
    ['Lentitud extrema en la red', 'Abrir carpetas compartidas tarda minutos y las videollamadas se cortan.'],
    ['Punto de red sin servicio', 'El punto de red del escritorio no entrega dirección IP al conectar el cable.'],
    ['DNS no resuelve sitios internos', 'Los sitios de la intranet no cargan por nombre pero sí por dirección IP.'],
  ],
  4: [
    ['ERP muestra error al generar factura', 'Al emitir una factura el ERP muestra "Error 500" y no guarda el documento.'],
    ['CRM no sincroniza contactos', 'Los contactos nuevos del CRM no aparecen en la aplicación móvil desde ayer.'],
    ['Sistema de nómina no calcula horas extra', 'El cálculo de la quincena omite las horas extra registradas en el módulo de asistencia.'],
    ['Reporte de ventas no carga', 'El reporte mensual de ventas queda cargando indefinidamente en el portal interno.'],
    ['Aplicación web interna cierra la sesión', 'El portal interno cierra la sesión a los pocos segundos de iniciar.'],
    ['Error de permisos en módulo de inventario', 'El usuario recibe "Acceso denegado" al registrar entradas de inventario.'],
  ],
  5: [
    ['Servidor de archivos no disponible', 'La unidad compartida Z: aparece desconectada para todos los usuarios del área.'],
    ['Respaldo nocturno falló', 'El informe del respaldo indica que la tarea nocturna terminó con errores de escritura.'],
    ['Espacio insuficiente en carpeta compartida', 'No se pueden guardar archivos en la carpeta del departamento: disco lleno.'],
    ['Servidor de base de datos con alto uso de CPU', 'El servidor de base de datos mantiene la CPU por encima del 95 % y las aplicaciones responden lento.'],
    ['Certificado SSL vencido en portal interno', 'El navegador muestra advertencia de certificado vencido al abrir el portal.'],
  ],
  6: [
    ['Correo no sincroniza en Outlook', 'Outlook muestra "Desconectado" y no recibe correos nuevos desde la mañana.'],
    ['Buzón de correo lleno', 'El usuario recibe avisos de buzón lleno y los correos entrantes son rechazados.'],
    ['Videollamada sin audio', 'En las videollamadas los demás participantes no escuchan al usuario aunque el micrófono funciona.'],
    ['Calendario compartido no se actualiza', 'Las reuniones nuevas no aparecen en el calendario compartido del equipo.'],
    ['Correos enviados llegan a spam', 'Los clientes reportan que los correos del área llegan a la carpeta de spam.'],
  ],
  7: [
    ['Cuenta bloqueada por intentos fallidos', 'El usuario no puede iniciar sesión: la cuenta se bloqueó tras varios intentos fallidos.'],
    ['Restablecer contraseña vencida', 'La contraseña venció y el portal de autoservicio no envía el código de verificación.'],
    ['Solicitud de acceso a carpeta compartida', 'Se requiere acceso de lectura a la carpeta del proyecto para un usuario nuevo.'],
    ['MFA no llega al teléfono', 'El código de autenticación multifactor no llega por SMS ni a la aplicación.'],
    ['Usuario nuevo sin cuenta de dominio', 'Un colaborador que ingresó hoy aún no tiene cuenta para iniciar sesión.'],
  ],
};

// Detalles que se agregan a la descripcion para que no haya textos identicos
const DETALLES = [
  'Ya se reinició el equipo sin resultado.',
  'El problema afecta a varias personas del área.',
  'Sucede de forma intermitente desde hace dos días.',
  'Se necesita con urgencia para el cierre del mes.',
  'Se adjunta captura de pantalla del error.',
  'Ocurre solo en este equipo.',
  'Comenzó después de un corte de energía.',
  'El usuario trabaja de forma remota.',
];

// [prioridad, peso, horas minimas, horas maximas de resolucion]
const PRIORIDADES = [
  ['BAJA', 25, 24, 168],
  ['MEDIA', 40, 6, 72],
  ['ALTA', 25, 2, 24],
  ['CRITICA', 10, 0.5, 8],
];

// ---------- generacion --------------------------------------------------------
function fechaCreacion() {
  // Densidad lineal creciente (el final del periodo tiene el doble que el inicio):
  // inversa de la CDF de f(x) proporcional a (1 + x) en [0, 1]
  const norm = Math.sqrt(1 + 3 * rand()) - 1;
  let ms = START_MS + norm * (END_MS - START_MS);
  let day = Math.floor(ms / DAY) * DAY;
  // 85 % de los incidentes en dias habiles
  const dow = new Date(day).getUTCDay();
  if ((dow === 0 || dow === 6) && rand() < 0.85) day += (dow === 6 ? 2 : 1) * DAY;
  if (day > toMs(END)) day -= 3 * DAY;
  // horario laboral 07:00 - 18:59
  ms = day + int(7, 18) * HOUR + int(0, 59) * 60000 + int(0, 59) * 1000;
  return ms;
}

// Pico: caida de red en una semana concreta (dato util para el informe)
const PICO_INICIO = toMs('2026-09-14');
const PICO_INCIDENTES = 12;

function generarIncidente(id, forzado) {
  const categoria_id = forzado?.categoria_id ?? Number(weighted(Object.entries(CATEGORIAS).map(([k, c]) => [k, c.peso])));
  const [titulo, base] = forzado?.plantilla ?? pick(PLANTILLAS[categoria_id]);
  const descripcion = `${base} ${pick(DETALLES)}`;
  const [prioridad, , hMin, hMax] = forzado?.prioridad
    ? PRIORIDADES.find((p) => p[0] === forzado.prioridad)
    : weighted(PRIORIDADES.map((p) => [p, p[1]]));
  const creacion = forzado?.creacion ?? fechaCreacion();
  const usuario_id = int(1, TOTAL_USUARIOS);

  // Probabilidad de estar resuelto: crece con la antiguedad del incidente
  const edadDias = (END_MS - creacion) / DAY;
  const pResuelto = Math.min(0.95, 0.3 + edadDias / 45);
  const horas = between(hMin, hMax) * CATEGORIAS[categoria_id].factor;
  const resolucion = creacion + Math.round(horas * HOUR);

  let estado;
  let fecha_resolucion = null;
  if (rand() < pResuelto && resolucion <= END_MS) {
    fecha_resolucion = resolucion;
    estado = (END_MS - resolucion) / DAY > 7 && rand() < 0.6 ? 'CERRADO' : 'RESUELTO';
  } else {
    estado = rand() < 0.55 ? 'EN_PROGRESO' : 'ABIERTO';
  }

  // Ultima modificacion: resolucion, o algun momento entre la creacion y "hoy"
  const actualizacion = fecha_resolucion
    ? fecha_resolucion + (estado === 'CERRADO' ? int(1, 5) * DAY : 0)
    : estado === 'EN_PROGRESO'
      ? Math.min(END_MS, creacion + int(1, 48) * HOUR)
      : creacion;

  return {
    id,
    titulo,
    descripcion,
    categoria_id,
    prioridad,
    estado,
    fecha_creacion: fmt(creacion),
    fecha_actualizacion: fmt(Math.min(actualizacion, END_MS)),
    fecha_resolucion: fecha_resolucion ? fmt(fecha_resolucion) : null,
    usuario_id,
  };
}

const incidentes = [];
const normales = COUNT - PICO_INCIDENTES;
for (let i = 0; i < normales; i++) incidentes.push(generarIncidente(0));
for (let i = 0; i < PICO_INCIDENTES; i++) {
  incidentes.push(
    generarIncidente(0, {
      categoria_id: 3,
      plantilla: pick(PLANTILLAS[3].slice(0, 4)),
      prioridad: rand() < 0.5 ? 'ALTA' : 'CRITICA',
      creacion: PICO_INICIO + int(0, 4) * DAY + int(7, 18) * HOUR + int(0, 59) * 60000,
    })
  );
}
// ids en orden cronologico, como si se hubieran registrado en el tiempo
incidentes.sort((a, b) => a.fecha_creacion.localeCompare(b.fecha_creacion));
incidentes.forEach((inc, idx) => (inc.id = idx + 1));

// ---------- verificacion de coherencia ----------------------------------------
for (const inc of incidentes) {
  const resuelto = inc.estado === 'RESUELTO' || inc.estado === 'CERRADO';
  if (resuelto !== Boolean(inc.fecha_resolucion)) throw new Error(`Incoherente: incidente ${inc.id}`);
  if (inc.fecha_resolucion && inc.fecha_resolucion < inc.fecha_creacion) throw new Error(`Resolucion antes de creacion: ${inc.id}`);
  if (inc.fecha_actualizacion < inc.fecha_creacion) throw new Error(`Actualizacion antes de creacion: ${inc.id}`);
}

// ---------- resumen + SQL -----------------------------------------------------
const contar = (key) =>
  incidentes.reduce((acc, inc) => ((acc[inc[key]] = (acc[inc[key]] || 0) + 1), acc), {});
const porCategoria = Object.fromEntries(
  Object.entries(contar('categoria_id')).map(([k, v]) => [CATEGORIAS[k].nombre, v])
);
const resumen = [
  `Total: ${incidentes.length}  (semilla=${SEED}, periodo ${START} a ${END})`,
  `Por categoria: ${JSON.stringify(porCategoria)}`,
  `Por prioridad: ${JSON.stringify(contar('prioridad'))}`,
  `Por estado:    ${JSON.stringify(contar('estado'))}`,
  `Pico: ${PICO_INCIDENTES} incidentes extra de Conectividad en la semana del 2026-09-14`,
];

const cols = ['id', 'titulo', 'descripcion', 'categoria_id', 'prioridad', 'estado', 'fecha_creacion', 'fecha_actualizacion', 'fecha_resolucion', 'usuario_id'];
const lotes = [];
for (let i = 0; i < incidentes.length; i += 50) {
  const values = incidentes
    .slice(i, i + 50)
    .map((inc) => `  (${cols.map((c) => mysql.escape(inc[c])).join(', ')})`)
    .join(',\n');
  lotes.push(`INSERT IGNORE INTO incidente (${cols.join(', ')}) VALUES\n${values};`);
}

const sql = `-- =============================================================================
-- Semilla 04 - Incidentes sinteticos
-- ARCHIVO GENERADO: no editar a mano. Regenerar con:
--   npm run seed:generate   (node scripts/generate-incidents-seed.js --seed ${SEED} --count ${COUNT} --start ${START} --end ${END})
-- Requiere 01_usuarios.sql y 02_categorias.sql.
--
${resumen.map((l) => `-- ${l}`).join('\n')}
-- =============================================================================
USE sai_ti;
SET NAMES utf8mb4;

${lotes.join('\n\n')}
`;

mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, sql, 'utf8');
console.log(`Generado ${OUT}`);
console.log(resumen.join('\n'));
