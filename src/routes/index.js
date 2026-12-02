import { Router } from 'express';
import { apiVersion } from '../utils/version.js';
import incidentsRoutes from './incidents.routes.js';
import analyticsRoutes from './analytics.routes.js';
import { incidentAssistsRouter, assistsRouter } from './assist.routes.js';
import { servicioIndexacionArticulos } from '../services/articleIndexing.service.js';

const router = Router();

router.get('/version', (req, res) => {
  res.json({ version: apiVersion });
});

router.use('/incidents/:id/assists', incidentAssistsRouter);
router.use('/incidents/:id/assist', incidentAssistsRouter);
router.use('/incidents', incidentsRoutes);
router.use('/assists', assistsRouter);
router.use('/search', semanticSearchRouter);
router.use('/analytics', analyticsRoutes);

router.post('/knowledge/reindex', async (req, res, next) => {
  try {
    const resumen = await servicioIndexacionArticulos.reindexarTodos();
    res.status(200).json({
      data: resumen,
      message: `Reindexacion completada: ${resumen.indexed} indexados, ${resumen.unchanged} sin cambios, ${resumen.removed} retirados, ${resumen.failed} errores.`,
    });
  } catch (error) {
    next(error);
  }
});

router.post('/knowledge/:id/index', async (req, res, next) => {
  try {
    const resultado = await servicioIndexacionArticulos.indexarPorId(req.params.id, req.body || {});
    res.status(200).json({ data: resultado });
  } catch (error) {
    next(error);
  }
});

export default router;
