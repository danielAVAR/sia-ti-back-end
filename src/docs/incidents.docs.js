// Documentacion OpenAPI del modulo de incidentes (RF01)
const filtros = [
  { name: 'categoria_id', in: 'query', schema: { type: 'integer', minimum: 1 } },
  { name: 'prioridad', in: 'query', schema: { type: 'string', enum: ['BAJA', 'MEDIA', 'ALTA', 'CRITICA'] } },
  { name: 'estado', in: 'query', schema: { type: 'string', enum: ['ABIERTO', 'EN_PROGRESO', 'RESUELTO', 'CERRADO'] } },
  { name: 'fecha_desde', in: 'query', schema: { type: 'string', format: 'date' }, description: 'Inclusiva (YYYY-MM-DD)' },
  { name: 'fecha_hasta', in: 'query', schema: { type: 'string', format: 'date' }, description: 'Inclusiva (YYYY-MM-DD)' },
];

export const incidentFilterParams = filtros;

export const incidentSchemas = {
  IncidentInput: {
    type: 'object',
    required: ['titulo', 'descripcion', 'categoria_id', 'usuario_id'],
    properties: {
      titulo: { type: 'string', maxLength: 200, example: 'No hay conexion a internet en el piso 3' },
      descripcion: { type: 'string', example: 'Desde las 8:00 los equipos del piso 3 no navegan; el switch parpadea en ambar.' },
      categoria_id: { type: 'integer', minimum: 1, example: 3 },
      usuario_id: { type: 'integer', minimum: 1, example: 1 },
      prioridad: { type: 'string', enum: ['BAJA', 'MEDIA', 'ALTA', 'CRITICA'], default: 'MEDIA' },
    },
  },
  EstadoInput: {
    type: 'object',
    required: ['estado'],
    properties: { estado: { type: 'string', enum: ['ABIERTO', 'EN_PROGRESO', 'RESUELTO', 'CERRADO'] } },
  },
  Incident: {
    type: 'object',
    properties: {
      id: { type: 'integer' },
      titulo: { type: 'string' },
      descripcion: { type: 'string' },
      prioridad: { type: 'string' },
      estado: { type: 'string' },
      fecha_creacion: { type: 'string', example: '2026-11-30 09:15:00' },
      fecha_actualizacion: { type: 'string' },
      fecha_resolucion: { type: 'string', nullable: true },
      categoria: { type: 'object', properties: { id: { type: 'integer' }, nombre: { type: 'string' } } },
      usuario: { type: 'object', properties: { id: { type: 'integer' }, nombre: { type: 'string' }, area: { type: 'string' } } },
      total_consultas_ia: { type: 'integer', description: 'Solo en el detalle' },
    },
  },
};

const errorRef = { content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } };

export const incidentPaths = {
  '/incidents': {
    post: {
      tags: ['Incidentes'],
      summary: 'Registrar incidente',
      requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/IncidentInput' } } } },
      responses: {
        201: { description: 'Incidente creado (estado ABIERTO).' },
        400: { description: 'Datos invalidos, descripcion vacia o categoria/usuario inexistente.', ...errorRef },
      },
    },
    get: {
      tags: ['Incidentes'],
      summary: 'Listar incidentes con filtros y paginacion',
      parameters: [
        ...filtros,
        { name: 'usuario_id', in: 'query', schema: { type: 'integer', minimum: 1 } },
        { name: 'q', in: 'query', schema: { type: 'string' }, description: 'Texto en titulo o descripcion' },
        { name: 'orden', in: 'query', schema: { type: 'string', enum: ['recientes', 'antiguos', 'prioridad'], default: 'recientes' } },
        { name: 'page', in: 'query', schema: { type: 'integer', minimum: 1, default: 1 } },
        { name: 'limit', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 100, default: 20 } },
      ],
      responses: { 200: { description: '{ data: Incident[], pagination }' }, 400: { description: 'Filtro invalido.', ...errorRef } },
    },
  },
  '/incidents/{id}': {
    parameters: [{ $ref: '#/components/parameters/Id' }],
    get: {
      tags: ['Incidentes'],
      summary: 'Detalle de incidente',
      responses: { 200: { description: '{ data: Incident }' }, 404: { description: 'No existe.', ...errorRef } },
    },
  },
  '/incidents/{id}/estado': {
    parameters: [{ $ref: '#/components/parameters/Id' }],
    patch: {
      tags: ['Incidentes'],
      summary: 'Cambiar estado (guarda fecha_resolucion al resolver)',
      description:
        'Transiciones: ABIERTO -> EN_PROGRESO/RESUELTO/CERRADO; EN_PROGRESO -> ABIERTO/RESUELTO/CERRADO; ' +
        'RESUELTO -> CERRADO/ABIERTO/EN_PROGRESO (reabrir limpia fecha_resolucion); CERRADO es final.',
      requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/EstadoInput' } } } },
      responses: {
        200: { description: 'Incidente actualizado.' },
        400: { description: 'Estado invalido.', ...errorRef },
        404: { description: 'No existe.', ...errorRef },
        409: { description: 'Transicion no permitida.', ...errorRef },
      },
    },
  },
};
