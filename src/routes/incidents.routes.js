import { Router } from 'express';
import * as controller from '../controllers/incidents.controller.js';
import { validate } from '../middlewares/validate.middleware.js';
import {
  createIncidentDto,
  listIncidentsDto,
  incidentIdDto,
  updateEstadoDto,
} from '../dtos/incidents.dto.js';

const router = Router();

router.post('/', validate(createIncidentDto), controller.create);
router.get('/', validate(listIncidentsDto), controller.list);
router.get('/:id', validate(incidentIdDto), controller.detail);
router.patch('/:id/estado', validate(updateEstadoDto), controller.updateEstado);
// Alias: PATCH /api/incidents/:id con { "estado": "..." }
router.patch('/:id', validate(updateEstadoDto), controller.updateEstado);

export default router;
