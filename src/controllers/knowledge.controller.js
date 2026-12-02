import { knowledgeService } from '../services/knowledge.service.js';

export function createKnowledgeController(service = knowledgeService) {
  return {
    async list(req, res) {
      const data = await service.listArticles(req.dto);
      res.json({ data });
    },

    async listEligible(req, res) {
      const data = await service.listEligibleSources();
      res.json({ data });
    },

    async getById(req, res) {
      const data = await service.getArticleById(req.dto.id);
      res.json({ data });
    },

    async create(req, res) {
      const data = await service.createArticle(req.dto);
      res.status(201).json({ data });
    },

    async update(req, res) {
      const data = await service.updateArticle(req.dto.id, req.dto);
      res.json({ data });
    },

    async setActive(req, res) {
      const data = await service.setArticleActive(req.dto.id, req.dto.activo);
      res.json({ data });
    },

    async setVerified(req, res) {
      const data = await service.setArticleVerified(req.dto.id, req.dto.verificado);
      res.json({ data });
    },

    async reindex(req, res) {
      const result = await service.triggerReindex();
      res.json(result);
    },
  };
}

export const knowledgeController = createKnowledgeController();
