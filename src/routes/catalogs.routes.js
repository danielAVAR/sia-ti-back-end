import { Router } from 'express';
import { catalogsController } from '../controllers/catalogs.controller.js';
import { validate } from '../middlewares/validate.middleware.js';
import { listCatalogsDto } from '../dtos/catalogs.dto.js';

const router = Router();

router.get('/categories', validate(listCatalogsDto), catalogsController.getCategories);
router.get('/users', validate(listCatalogsDto), catalogsController.getUsers);
router.get('/catalogs/constants', catalogsController.getConstants);

export default router;
