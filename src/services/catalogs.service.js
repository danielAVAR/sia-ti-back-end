import { catalogsRepository } from '../repositories/catalogs.repository.js';
import { toCategoryDto, toUserDto } from '../dtos/catalogs.dto.js';
import { INCIDENT_STATUS_CATALOG, INCIDENT_PRIORITY_CATALOG } from '../constants/incident.constants.js';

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
        estados: INCIDENT_STATUS_CATALOG,
        prioridades: INCIDENT_PRIORITY_CATALOG,
      };
    },
  };
}

export const catalogsService = createCatalogsService();
