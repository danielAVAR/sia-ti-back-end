// DTOs del historial de consultas IA (RF08)
import { LISTA_ESTADOS_CONSULTA } from '../utils/constantes.js';
import { idParam, optionalEnum } from './common.dto.js';

// GET /api/incidents/:id/assists?estado=
export const incidentAssistsDto = {
  ...idParam('id', 'El id del incidente'),
  estado: { in: ['query'], ...optionalEnum(LISTA_ESTADOS_CONSULTA, 'estado') },
};

// GET /api/assists/:id
export const assistIdDto = idParam('id', 'El id de la consulta');
