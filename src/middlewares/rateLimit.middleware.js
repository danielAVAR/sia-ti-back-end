import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';

export const general = rateLimit({
  windowMs: env.rateLimit.windowMs,
  limit: env.rateLimit.max,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'TooManyRequests', code: 'RATE_LIMIT', message: 'Demasiadas peticiones, intente mas tarde' },
});
