import express from 'express';
import passport from 'passport';
import swaggerUi from 'swagger-ui-express';
import './config/passport.js';

import swaggerSpec from './config/swagger.js';
import { corsMiddleware } from './middlewares/cors.middleware.js';
import { requestLogger } from './middlewares/requestLogger.middleware.js';
import { general } from './middlewares/rateLimit.middleware.js';
import apiRoutes from './routes/index.js';
import notFound from './middlewares/notFound.middleware.js';
import { errorHandler } from './middlewares/error.middleware.js';

const app = express();

// The app runs behind one reverse proxy in production (Render), which supplies
app.set('trust proxy', 1);

app.use(requestLogger);
app.use(corsMiddleware);
app.use(express.json({ limit: '100kb' }));
app.use(passport.initialize());
app.use(general);
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));
// /api es la ruta del contrato (frontend y pruebas). /api/v1 se mantiene como alias.
app.use('/api', apiRoutes);
app.use('/api/v1', apiRoutes);
app.use(notFound);
app.use(errorHandler);

export default app;
