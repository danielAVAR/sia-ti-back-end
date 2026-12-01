import { Router } from 'express';
import { apiVersion } from '../utils/version.js';
import catalogsRoutes from './catalogs.routes.js';

const router = Router();

router.get('/version', (req, res) => {
  res.json({ version: apiVersion });
});

router.use('/', catalogsRoutes);

export default router;
