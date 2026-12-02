import { catalogsService } from '../services/catalogs.service.js';

export function createCatalogsController(service = catalogsService) {
  return {
    async getCategories(req, res) {
      const data = await service.listCategories(req.dto);
      res.json({ data });
    },

    async getUsers(req, res) {
      const data = await service.listUsers(req.dto);
      res.json({ data });
    },

    getConstants(req, res) {
      const data = service.getIncidentConstants();
      res.json({ data });
    },
  };
}

export const catalogsController = createCatalogsController();
