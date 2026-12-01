import { Router } from 'express';
import { catalogsController } from '../controllers/catalogs.controller.js';
import { listCatalogsQueryDto } from '../dtos/catalogs.dto.js';

const router = Router();

router.get('/categories', listCatalogsQueryDto, catalogsController.getCategories);
router.get('/users', listCatalogsQueryDto, catalogsController.getUsers);
router.get('/catalogs/constants', catalogsController.getConstants);

export default router;
