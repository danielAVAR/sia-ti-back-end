import { Router } from 'express';
import { knowledgeController } from '../controllers/knowledge.controller.js';
import { validate } from '../middlewares/validate.middleware.js';
import {
  articleIdDto,
  listKnowledgeDto,
  normalizeArticleBody,
  toggleActiveDto,
  toggleVerifiedDto,
  updateArticleDto,
  upsertArticleDto,
} from '../dtos/knowledge.dto.js';

const router = Router();

router.get('/', validate(listKnowledgeDto), knowledgeController.list);
router.get('/eligible', knowledgeController.listEligible);
router.post('/reindex', knowledgeController.reindex);
router.get('/:id', validate(articleIdDto), knowledgeController.getById);
router.post('/', normalizeArticleBody, validate(upsertArticleDto), knowledgeController.create);
router.put('/:id', normalizeArticleBody, validate(updateArticleDto), knowledgeController.update);
router.patch('/:id/active', normalizeArticleBody, validate(toggleActiveDto), knowledgeController.setActive);
router.patch('/:id/verify', normalizeArticleBody, validate(toggleVerifiedDto), knowledgeController.setVerified);

export default router;
