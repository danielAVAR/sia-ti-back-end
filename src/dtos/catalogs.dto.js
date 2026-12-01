import { query } from 'express-validator';
import { validateRequest } from '../utils/validateRequest.js';

export const listCatalogsQueryDto = [
  query('search')
    .optional()
    .trim()
    .isLength({ max: 100 })
    .withMessage('search no puede superar 100 caracteres'),
  query('area')
    .optional()
    .trim()
    .isLength({ max: 100 })
    .withMessage('area no puede superar 100 caracteres'),
  validateRequest,
];

export function toCategoryDto(row) {
  return {
    id: row.id,
    nombre: row.nombre,
    descripcion: row.descripcion ?? null,
  };
}

export function toUserDto(row) {
  return {
    id: row.id,
    nombre: row.nombre,
    correo: row.correo,
    area: row.area,
  };
}
