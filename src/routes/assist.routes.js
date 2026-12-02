import { Router } from 'express';
import * as controller from '../controllers/assist.controller.js';
import { validate } from '../middlewares/validate.middleware.js';
import {
  incidentAssistsDto,
  assistIdDto,
  assistIncidentDto,
  semanticSearchDto,
} from '../dtos/assist.dto.js';

// Historial (D) y asistencia RAG (L) usando history.service.js
export const incidentAssistsRouter = Router({ mergeParams: true });
incidentAssistsRouter.get('/', validate(incidentAssistsDto), controller.listByIncident);
incidentAssistsRouter.post('/', validate(assistIncidentDto), controller.assistIncident);

export const assistsRouter = Router();
assistsRouter.get('/:id', validate(assistIdDto), controller.detail);

export const semanticSearchRouter = Router();
semanticSearchRouter.post('/semantic', validate(semanticSearchDto), controller.semanticSearch);
