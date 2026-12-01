import { Router } from 'express';
import { apiVersion } from '../utils/version.js';
import incidentsRoutes from './incidents.routes.js';
import analyticsRoutes from './analytics.routes.js';
import { incidentAssistsRouter, assistsRouter, semanticSearchRouter } from './assist.routes.js';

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

export default router;
