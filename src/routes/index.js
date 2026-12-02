import { Router } from 'express';
import { apiVersion } from '../utils/version.js';
import incidentsRoutes from './incidents.routes.js';
import analyticsRoutes from './analytics.routes.js';
import { incidentAssistsRouter, assistsRouter, semanticSearchRouter } from './assist.routes.js';
import { servicioIndexacionArticulos } from '../services/articleIndexing.service.js';
import { validate } from '../middlewares/validate.middleware.js';
import { indexArticleDto } from '../dtos/assist.dto.js';
import catalogsRoutes from './catalogs.routes.js';
import knowledgeRoutes from './knowledge.routes.js';
import ratingsRoutes from './ratings.routes.js';

const router = Router();

router.get('/version', (req, res) => {
  res.json({ version: apiVersion });
});

router.use('/', catalogsRoutes);
router.use('/incidents/:id/assists', incidentAssistsRouter);
router.use('/incidents/:id/assist', incidentAssistsRouter);
router.use('/incidents', incidentsRoutes);
router.use('/assists', assistsRouter);
router.use('/search', semanticSearchRouter);
router.use('/analytics', analyticsRoutes);
router.use('/knowledge', knowledgeRoutes);
router.use('/responses', ratingsRoutes);

router.post('/knowledge/:id/index', validate(indexArticleDto), async (req, res, next) => {
  try {
    const { id, ...sobreescritura } = req.dto;
    const resultado = await servicioIndexacionArticulos.indexarPorId(id, sobreescritura);
    res.status(200).json({ data: resultado });
  } catch (error) {
    next(error);
  }
});

export default router;
