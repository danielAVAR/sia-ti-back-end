import express from 'express';
import cors from 'cors';
import passport from 'passport';
import swaggerUi from 'swagger-ui-express';
import './config/passport.js';

import { env } from './config/env.js';
import swaggerSpec from './config/swagger.js';
import { general } from './middlewares/rateLimit.middleware.js';
import apiRoutes from './routes/index.js';
import notFound from './middlewares/notFound.middleware.js';
import { errorHandler } from './middlewares/error.middleware.js';

const app = express();

// The app runs behind one reverse proxy in production (Render), which supplies
app.set('trust proxy', 1);

app.use(cors({ origin: env.frontendUrls }));
app.use(express.json());
app.use(passport.initialize());
app.use(general);
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));
// /api es la ruta del contrato (frontend y pruebas). /api/v1 se mantiene como alias.
app.use('/api', apiRoutes);
app.use('/api/v1', apiRoutes);
app.use(notFound);
app.use(errorHandler);

export default app;
