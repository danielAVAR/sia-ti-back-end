/**
 * Constantes oficiales de estados y prioridades alineadas con sql/schema.sql.
 */
export const INCIDENT_STATUS = Object.freeze({
  ABIERTO: 'ABIERTO',
  EN_PROGRESO: 'EN_PROGRESO',
  RESUELTO: 'RESUELTO',
  CERRADO: 'CERRADO',
});

export const INCIDENT_STATUS_VALUES = Object.freeze(Object.values(INCIDENT_STATUS));

export const INCIDENT_STATUS_CATALOG = Object.freeze([
  { key: 'ABIERTO', label: 'Abierto' },
  { key: 'EN_PROGRESO', label: 'En progreso' },
  { key: 'RESUELTO', label: 'Resuelto' },
  { key: 'CERRADO', label: 'Cerrado' },
]);

export const INCIDENT_PRIORITY = Object.freeze({
  BAJA: 'BAJA',
  MEDIA: 'MEDIA',
  ALTA: 'ALTA',
  CRITICA: 'CRITICA',
});

export const INCIDENT_PRIORITY_VALUES = Object.freeze(Object.values(INCIDENT_PRIORITY));

export const INCIDENT_PRIORITY_CATALOG = Object.freeze([
  { key: 'BAJA', label: 'Baja' },
  { key: 'MEDIA', label: 'Media' },
  { key: 'ALTA', label: 'Alta' },
  { key: 'CRITICA', label: 'Crítica' },
]);

export const ARTICLE_STATUS = Object.freeze({
  BORRADOR: 'BORRADOR',
  PUBLICADO: 'PUBLICADO',
  ARCHIVADO: 'ARCHIVADO',
});
