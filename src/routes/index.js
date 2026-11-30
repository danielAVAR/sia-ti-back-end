import { Router } from 'express';
import { apiVersion } from '../utils/version.js';

const router = Router();

router.get('/version', (req, res) => {
  res.json({ version: apiVersion });
});

export default router;
