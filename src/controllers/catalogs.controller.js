import { catalogsService } from '../services/catalogs.service.js';

export function createCatalogsController(service = catalogsService) {
  return {
    async getCategories(req, res) {
      const { search } = req.query;
      const data = await service.listCategories({ search });
      res.json({ data });
    },

    async getUsers(req, res) {
      const { search, area } = req.query;
      const data = await service.listUsers({ search, area });
      res.json({ data });
    },

    getConstants(req, res) {
      const data = service.getIncidentConstants();
      res.json({ data });
    },
  };
}

export const catalogsController = createCatalogsController();
