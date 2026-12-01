import { env } from './env.js';
import { apiVersion } from '../utils/version.js';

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
  tags: [{ name: 'Sistema', description: 'Informacion de la API.' }],
  paths: {
    '/version': {
      get: {
        tags: ['Sistema'],
        summary: 'Consultar version semver',
        responses: { 200: { description: 'Version de package.json.' } },
      },
    },
  },
  components: {
    parameters: {
      Id: { name: 'id', in: 'path', required: true, schema: { type: 'integer', minimum: 1 } },
    },
    schemas: {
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
