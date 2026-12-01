import { validationResult } from 'express-validator';
import { AppError } from './appError.js';

/**
 * Middleware compartido para validar DTOs basados en express-validator.
 */
export function validateRequest(req, res, next) {
  const result = validationResult(req);
  if (result.isEmpty()) return next();

  const details = result.array({ onlyFirstError: true }).map((e) => `${e.path}: ${e.msg}`);
  return next(new AppError(400, details.join('; '), 'ValidationError'));
}
