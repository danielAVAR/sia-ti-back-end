import { catalogsRepository } from '../repositories/catalogs.repository.js';
import { toCategoryDto, toUserDto } from '../dtos/catalogs.dto.js';
import { ESTADOS_INCIDENTE, LISTA_ESTADOS_INCIDENTE, PRIORIDADES } from '../utils/constantes.js';

const ETIQUETAS_ESTADO = Object.freeze({
  ABIERTO: 'Abierto',
  EN_PROGRESO: 'En progreso',
  RESUELTO: 'Resuelto',
  CERRADO: 'Cerrado',
});

const ETIQUETAS_PRIORIDAD = Object.freeze({
  BAJA: 'Baja',
  MEDIA: 'Media',
  ALTA: 'Alta',
  CRITICA: 'Crítica',
});

export function createCatalogsService(repository = catalogsRepository) {
  return {
    async listCategories(filters) {
      const rows = await repository.findAllCategories(filters);
      return rows.map(toCategoryDto);
    },

    async listUsers(filters) {
      const rows = await repository.findAllUsers(filters);
      return rows.map(toUserDto);
    },

    getIncidentConstants() {
      return {
        estados: LISTA_ESTADOS_INCIDENTE.map((key) => ({
          key,
          label: ETIQUETAS_ESTADO[key] || key,
        })),
        prioridades: PRIORIDADES.map((key) => ({
          key,
          label: ETIQUETAS_PRIORIDAD[key] || key,
        })),
        estadosMap: ESTADOS_INCIDENTE,
      };
    },
  };
}

export const catalogsService = createCatalogsService();
