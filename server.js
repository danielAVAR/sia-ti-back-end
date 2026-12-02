import app from './src/app.js';
import db from './src/config/db.js';
import { env } from './src/config/env.js';

try {
  await db.query('SELECT 1');
  app.listen(env.port, () => console.log(`SIA_TI API disponible en http://localhost:${env.port}/api`));
} catch (error) {
  console.error('No fue posible conectar con MySQL:', error.message);
  await db.end();
  process.exit(1);
}
