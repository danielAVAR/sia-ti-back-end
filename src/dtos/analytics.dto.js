// DTOs de /api/analytics: filtros del dashboard (RF07)
import { PRIORIDADES } from '../utils/constantes.js';
import { optionalId, optionalEnum, optionalFecha, fechaHastaDespuesDeDesde } from './common.dto.js';

export const analyticsFiltersDto = {
  fecha_desde: { in: ['query'], ...optionalFecha('fecha_desde') },
  fecha_hasta: { in: ['query'], ...optionalFecha('fecha_hasta'), ...fechaHastaDespuesDeDesde },
  categoria_id: { in: ['query'], ...optionalId('categoria_id') },
  prioridad: { in: ['query'], ...optionalEnum(PRIORIDADES, 'prioridad') },
};

export const analyticsTrendDto = {
  ...analyticsFiltersDto,
  granularidad: {
    in: ['query'],
    optional: true,
    isIn: { options: [['dia', 'semana']], errorMessage: 'granularidad debe ser dia o semana' },
  },
};
