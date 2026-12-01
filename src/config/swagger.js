import { env } from './env.js';
import { apiVersion } from '../utils/version.js';
import { incidentPaths, incidentSchemas } from '../docs/incidents.docs.js';
import { analyticsPaths } from '../docs/analytics.docs.js';
import { assistPaths, assistSchemas } from '../docs/assist.docs.js';

// Especificacion OpenAPI. Cada modulo agrega sus rutas en `paths`.
const swaggerSpec = {
  openapi: '3.0.3',
  info: {
    title: 'SIA_TI API',
    version: apiVersion,
    description:
      'Sistema inteligente de analisis de incidentes tecnologicos y asistencia mediante IA. ' +
      'Gestion de incidentes (RF01), analisis de datos (RF06) e historial de consultas IA (RF08).',
  },
  servers: [{ url: `http://localhost:${env.port}/api`, description: 'Desarrollo local' }],
  tags: [
    { name: 'Incidentes', description: 'Registro, consulta y cambio de estado (RF01).' },
    { name: 'Analisis', description: 'Indicadores calculados con SQL sobre los incidentes (RF06).' },
    { name: 'Historial IA', description: 'Consultas IA por incidente y sus estados (RF08).' },
    { name: 'Sistema', description: 'Informacion de la API.' },
  ],
  paths: {
    '/version': {
      get: {
        tags: ['Sistema'],
        summary: 'Consultar version semver',
        responses: { 200: { description: 'Version de package.json.' } },
      },
    },
    ...incidentPaths,
    ...analyticsPaths,
    ...assistPaths,
  },
  components: {
    parameters: {
      Id: { name: 'id', in: 'path', required: true, schema: { type: 'integer', minimum: 1 } },
    },
    schemas: {
      ...incidentSchemas,
      ...assistSchemas,
      Error: {
        type: 'object',
        properties: {
          error: { type: 'string', example: 'ValidationError' },
          code: { type: 'string', example: 'VALIDATION_ERROR' },
          message: { type: 'string' },
          details: { type: 'array', items: { type: 'object' } },
        },
      },
    },
  },
};

export default swaggerSpec;
