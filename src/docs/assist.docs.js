// Documentacion OpenAPI del historial de consultas IA (RF08)
const err = (d) => ({ description: d, content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } });

export const assistSchemas = {
  Consulta: {
    type: 'object',
    properties: {
      id: { type: 'integer' },
      incidente_id: { type: 'integer' },
      pregunta: { type: 'string' },
      estado: { type: 'string', enum: ['PENDIENTE', 'RESPONDIDA', 'SIN_RESULTADOS', 'ERROR'] },
      mensaje_error: { type: 'string', nullable: true },
      fecha: { type: 'string' },
      fecha_actualizacion: { type: 'string' },
      respuesta: {
        type: 'object',
        nullable: true,
        properties: {
          id: { type: 'integer' },
          texto: { type: 'string' },
          fecha: { type: 'string' },
          fuentes: {
            type: 'array',
            items: { type: 'object', properties: { articulo_id: { type: 'integer' }, titulo: { type: 'string' }, similitud: { type: 'number', minimum: 0, maximum: 1 } } },
          },
          calificacion: { type: 'object', nullable: true, properties: { id: { type: 'integer' }, puntuacion: { type: 'integer', minimum: 1, maximum: 5 }, comentario: { type: 'string', nullable: true } } },
        },
      },
    },
  },
};

export const assistPaths = {
  '/incidents/{id}/assists': {
    parameters: [{ $ref: '#/components/parameters/Id' }],
    get: {
      tags: ['Historial IA'],
      summary: 'Historial de consultas IA de un incidente',
      description: 'Mas recientes primero, con respuesta, fuentes (articulo + similitud) y calificacion.',
      parameters: [{ name: 'estado', in: 'query', schema: { type: 'string', enum: ['PENDIENTE', 'RESPONDIDA', 'SIN_RESULTADOS', 'ERROR'] } }],
      responses: { 200: { description: '{ data: Consulta[], incidente_id, total }' }, 400: err('Parametro invalido.'), 404: err('El incidente no existe.') },
    },
  },
  '/assists/{id}': {
    parameters: [{ $ref: '#/components/parameters/Id' }],
    get: {
      tags: ['Historial IA'],
      summary: 'Detalle de una consulta IA',
      responses: { 200: { description: '{ data: Consulta }' }, 404: err('La consulta no existe.') },
    },
  },
};
