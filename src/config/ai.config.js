import 'dotenv/config';

const TIEMPO_ESPERA_DEFECTO_MS = 30000;
// Valor provisional hasta calibrar con el set de evaluacion (evaluation/).
const UMBRAL_SIMILITUD_PROVISIONAL = 0.75;
const TOP_K_DEFECTO = 5;
const TOP_K_MINIMO = 3;
const TOP_K_MAXIMO = 5;

function leerObligatoria(origen, nombre, { ocultarValor = false } = {}) {
  const valor = origen[nombre];
  if (typeof valor !== 'string' || valor.trim() === '') {
    throw new Error(`La variable de entorno obligatoria ${nombre} no esta definida (revisar .env)`);
  }
  const limpio = valor.trim();
  if (!ocultarValor && nombre === 'N8N_WEBHOOK_URL') {
    return limpio.replace(/\/+$/, '');
  }
  return limpio;
}

function leerNumeroEnRango(origen, nombre, defecto, minimo, maximo) {
  const crudo = origen[nombre];
  if (crudo === undefined || crudo === '') return defecto;
  const numero = Number(crudo);
  if (!Number.isFinite(numero) || numero < minimo || numero > maximo) {
    throw new Error(`La variable de entorno ${nombre} debe ser un numero entre ${minimo} y ${maximo}`);
  }
  return numero;
}

function leerEnteroEnRango(origen, nombre, defecto, minimo, maximo) {
  const numero = leerNumeroEnRango(origen, nombre, defecto, minimo, maximo);
  if (!Number.isInteger(numero)) {
    throw new Error(`La variable de entorno ${nombre} debe ser un numero entero entre ${minimo} y ${maximo}`);
  }
  return numero;
}

export function cargarConfiguracionIA(origen = process.env) {
  const urlBase = leerObligatoria(origen, 'N8N_WEBHOOK_URL');
  const secreto = leerObligatoria(origen, 'N8N_WEBHOOK_SECRET', { ocultarValor: true });
  const tiempoEsperaMs = leerEnteroEnRango(origen, 'N8N_TIMEOUT_MS', TIEMPO_ESPERA_DEFECTO_MS, 1000, 300000);
  const umbralSimilitud = leerNumeroEnRango(origen, 'SIMILARITY_THRESHOLD', UMBRAL_SIMILITUD_PROVISIONAL, 0, 1);
  const topK = leerEnteroEnRango(origen, 'TOP_K', TOP_K_DEFECTO, TOP_K_MINIMO, TOP_K_MAXIMO);

  return Object.freeze({
    urlBase,
    secreto,
    tiempoEsperaMs,
    umbralSimilitud,
    topK,
  });
}

export const configuracionIA = cargarConfiguracionIA();

export default configuracionIA;
