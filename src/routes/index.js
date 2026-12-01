import { Router } from 'express';
import { apiVersion } from '../utils/version.js';
import incidentsRoutes from './incidents.routes.js';

const router = Router();

router.get('/version', (req, res) => {
  res.json({ version: apiVersion });
});

router.use('/incidents', incidentsRoutes);

export default router;
