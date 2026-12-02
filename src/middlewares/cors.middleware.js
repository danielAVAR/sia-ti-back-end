import cors from 'cors';
import { env } from '../config/env.js';

const LOCALHOST = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/;

// Solo el frontend habla con este backend (nunca con n8n/Qdrant/Gemini directamente).
// - FRONTEND_URL definido: solo esos origenes.
// - FRONTEND_URL vacio en desarrollo: cualquier localhost (Live Server, Vite, etc.).
// - Peticiones sin Origin (Postman, curl, servidor a servidor) siempre pasan.
function isAllowed(origin) {
  if (!origin) return true;
  if (env.frontendUrls.length > 0) return env.frontendUrls.includes(origin);
  return !env.isProduction && LOCALHOST.test(origin);
}

export const corsMiddleware = cors({
  origin(origin, callback) {
    callback(null, isAllowed(origin));
  },
  methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
});

export default corsMiddleware;
