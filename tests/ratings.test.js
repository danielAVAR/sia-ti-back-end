process.env.DB_USER = process.env.DB_USER || 'test_user';

import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';

const { createRatingsRepository } = await import('../src/repositories/ratings.repository.js');
const { createRatingsService } = await import('../src/services/ratings.service.js');
const { createRatingsController } = await import('../src/controllers/ratings.controller.js');
const { validate } = await import('../src/middlewares/validate.middleware.js');
const { errorHandler } = await import('../src/middlewares/error.middleware.js');
const { createRatingDto, normalizeRatingBody, ratingResponseIdDto } = await import('../src/dtos/ratings.dto.js');

function buildRatingsTestApp() {
  const responses = new Set([10, 11]);
  const ratings = [];
  let nextId = 1;

  const fakePool = {
    async query(sql, params = []) {
      if (sql.includes('FROM respuesta_ia WHERE id = ?')) {
        return [responses.has(Number(params[0])) ? [{ 1: 1 }] : []];
      }
      if (sql.includes('FROM calificacion WHERE respuesta_id = ?')) {
        const found = ratings.find((r) => r.respuesta_id === Number(params[0]));
        return [found ? [found] : []];
      }
      if (sql.startsWith('INSERT INTO calificacion')) {
        const [respuesta_id, puntuacion, comentario] = params;
        const row = { id: nextId++, respuesta_id, puntuacion, comentario };
        ratings.push(row);
        return [{ insertId: row.id }];
      }
      if (sql.includes('FROM calificacion WHERE id = ?')) {
        const found = ratings.find((r) => r.id === Number(params[0]));
        return [found ? [found] : []];
      }
      return [[]];
    },
  };

  const repo = createRatingsRepository(fakePool);
  const service = createRatingsService(repo);
  const ctrl = createRatingsController(service);

  const app = express();
  app.use(express.json());
  app.get('/api/responses/:id/rating', validate(ratingResponseIdDto), ctrl.getByResponse);
  app.post('/api/responses/:id/rating', normalizeRatingBody, validate(createRatingDto), ctrl.create);
  app.use(errorHandler);
  return app;
}

test('W-09 ratings (Prueba 10): valida rango 1-5, persiste y bloquea doble calificacion', async (t) => {
  const app = buildRatingsTestApp();
  const server = app.listen(0);
  t.after(() => server.close());
  const base = `http://127.0.0.1:${server.address().port}`;

  const invalid = await fetch(`${base}/api/responses/10/rating`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ puntuacion: 6 }),
  });
  assert.equal(invalid.status, 400);

  const notFound = await fetch(`${base}/api/responses/999/rating`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ puntuacion: 5 }),
  });
  assert.equal(notFound.status, 404);

  const created = await fetch(`${base}/api/responses/10/rating`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ rating: 5, comment: 'Solución clara y precisa' }),
  });
  assert.equal(created.status, 201);
  assert.deepEqual((await created.json()).data, {
    id: 1,
    respuesta_id: 10,
    puntuacion: 5,
    comentario: 'Solución clara y precisa',
  });

  const fetched = await fetch(`${base}/api/responses/10/rating`);
  assert.equal(fetched.status, 200);
  assert.equal((await fetched.json()).data.puntuacion, 5);

  const noComment = await fetch(`${base}/api/responses/11/rating`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ puntuacion: 4, comentario: null }),
  });
  assert.equal(noComment.status, 201);
  assert.equal((await noComment.json()).data.comentario, null);

  const dup = await fetch(`${base}/api/responses/10/rating`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ puntuacion: 3 }),
  });
  assert.equal(dup.status, 409);
});
