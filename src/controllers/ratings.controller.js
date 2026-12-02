import { ratingsService } from '../services/ratings.service.js';

export function createRatingsController(service = ratingsService) {
  return {
    async create(req, res) {
      const data = await service.rateResponse(req.dto.id, req.dto);
      res.status(201).json({ data });
    },

    async getByResponse(req, res) {
      const data = await service.getRatingByResponseId(req.dto.id);
      res.json({ data });
    },
  };
}

export const ratingsController = createRatingsController();
