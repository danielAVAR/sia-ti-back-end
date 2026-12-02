// Valores de dominio. Deben coincidir con los ENUM de sql/schema.sql.

export const PRIORIDADES = Object.freeze(['BAJA', 'MEDIA', 'ALTA', 'CRITICA']);

export const ESTADOS_INCIDENTE = Object.freeze({
  ABIERTO: 'ABIERTO',
  EN_PROGRESO: 'EN_PROGRESO',
  RESUELTO: 'RESUELTO',
  CERRADO: 'CERRADO',
});

export const LISTA_ESTADOS_INCIDENTE = Object.freeze(Object.values(ESTADOS_INCIDENTE));

// Estados que cuentan como "resuelto" para la tasa de resolucion y tiempos.
export const ESTADOS_RESUELTOS = Object.freeze([ESTADOS_INCIDENTE.RESUELTO, ESTADOS_INCIDENTE.CERRADO]);

// Transiciones permitidas en PATCH /api/incidents/:id/estado
export const TRANSICIONES_ESTADO = Object.freeze({
  ABIERTO: ['EN_PROGRESO', 'RESUELTO', 'CERRADO'],
  EN_PROGRESO: ['ABIERTO', 'RESUELTO', 'CERRADO'],
  RESUELTO: ['CERRADO', 'ABIERTO', 'EN_PROGRESO'], // reabrir limpia fecha_resolucion
  CERRADO: [], // estado final
});

// Estados del historial de consultas IA (RF08)
export const ESTADOS_CONSULTA = Object.freeze({
  PENDIENTE: 'PENDIENTE',
  RESPONDIDA: 'RESPONDIDA',
  SIN_RESULTADOS: 'SIN_RESULTADOS',
  ERROR: 'ERROR',
});

export const LISTA_ESTADOS_CONSULTA = Object.freeze(Object.values(ESTADOS_CONSULTA));

export const PAGINACION = Object.freeze({
  PAGINA_DEFECTO: 1,
  LIMITE_DEFECTO: 20,
  LIMITE_MAXIMO: 100,
});

export const LIMITES_TEXTO = Object.freeze({
  TITULO_INCIDENTE: 200,
  PREGUNTA_MIN: 1,
  MENSAJE_ERROR: 500,
});

// Limites de las consultas a la IA (RF04, RF05). Unica fuente de verdad:
// los usan tanto los DTO como aiAssist.service.js.
export const LIMITES_IA = Object.freeze({
  TOP_K_MINIMO: 3,
  TOP_K_MAXIMO: 5,
  UMBRAL_MINIMO: 0,
  UMBRAL_MAXIMO: 1,
  QUERY_MAX: 2000,
});

// Estados del contrato del webhook de indexacion (no son los ENUM de la tabla,
// que son BORRADOR / PUBLICADO / ARCHIVADO).
export const ESTADOS_WEBHOOK_ARTICULO = Object.freeze(['active', 'inactive']);
