import { Router } from 'express';
import * as controller from '../controllers/analytics.controller.js';
import { validate } from '../middlewares/validate.middleware.js';
import { analyticsFiltersDto, analyticsTrendDto } from '../dtos/analytics.dto.js';

// Todas aceptan ?fecha_desde&fecha_hasta&categoria_id&prioridad
const router = Router();
const filters = validate(analyticsFiltersDto);

router.get('/summary', validate(analyticsTrendDto), controller.summary);
router.get('/total', filters, controller.total);
router.get('/by-category', filters, controller.byCategory);
router.get('/trend', validate(analyticsTrendDto), controller.trend);
router.get('/resolution-rate', filters, controller.resolutionRate);
router.get('/avg-resolution-time', filters, controller.avgResolutionTime);
router.get('/top-category', filters, controller.topCategory);
router.get('/by-priority', filters, controller.byPriority);

export default router;
