import { Router } from 'express';
import { ratingsController } from '../controllers/ratings.controller.js';
import { validate } from '../middlewares/validate.middleware.js';
import { createRatingDto, normalizeRatingBody, ratingResponseIdDto } from '../dtos/ratings.dto.js';

const router = Router();

router.get('/:id/rating', validate(ratingResponseIdDto), ratingsController.getByResponse);
router.post('/:id/rating', normalizeRatingBody, validate(createRatingDto), ratingsController.create);

export default router;
