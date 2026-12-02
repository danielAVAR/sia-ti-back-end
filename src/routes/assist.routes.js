import { Router } from 'express';
import * as controller from '../controllers/assist.controller.js';
import { validate } from '../middlewares/validate.middleware.js';
import { incidentAssistsDto, assistIdDto } from '../dtos/assist.dto.js';

// Historial (D). El POST de asistencia que llama a n8n lo agrega L aqui,
// usando registerConsulta / completeConsulta / failConsulta de services/history.service.js
export const incidentAssistsRouter = Router({ mergeParams: true });
incidentAssistsRouter.get('/', validate(incidentAssistsDto), controller.listByIncident);

export const assistsRouter = Router();
assistsRouter.get('/:id', validate(assistIdDto), controller.detail);
