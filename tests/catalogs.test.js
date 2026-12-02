process.env.DB_USER = process.env.DB_USER || 'test_user';

import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';

const { createCatalogsRepository } = await import('../src/repositories/catalogs.repository.js');
const { createCatalogsService } = await import('../src/services/catalogs.service.js');
const { createCatalogsController } = await import('../src/controllers/catalogs.controller.js');
const { listCatalogsDto } = await import('../src/dtos/catalogs.dto.js');
const { validate } = await import('../src/middlewares/validate.middleware.js');
const { errorHandler } = await import('../src/middlewares/error.middleware.js');
const { LISTA_ESTADOS_INCIDENTE, PRIORIDADES } = await import('../src/utils/constantes.js');

function buildTestApp(mockRows) {
  const queries = [];
  const fakePool = {
    async query(sql, params = []) {
      queries.push({ sql, params });
      if (sql.includes('FROM categoria')) return [mockRows.categories];
      if (sql.includes('FROM usuario')) return [mockRows.users];
      return [[]];
    },
  };
  const repo = createCatalogsRepository(fakePool);
  const service = createCatalogsService(repo);
  const ctrl = createCatalogsController(service);
  const app = express();
  app.get('/api/categories', validate(listCatalogsDto), ctrl.getCategories);
  app.get('/api/users', validate(listCatalogsDto), ctrl.getUsers);
  app.get('/api/catalogs/constants', ctrl.getConstants);
  app.use(errorHandler);
  return { app, queries };
}

test('W-04 catalogs: lista categorias, usuarios y constantes desde constantes.js', async (t) => {
  const { app, queries } = buildTestApp({
    categories: [{ id: 3, nombre: 'Conectividad', descripcion: 'Red, Wi-Fi y VPN', oculto: 'x' }],
    users: [{ id: 1, nombre: 'Ana Pérez', correo: 'ana@empresa.com', area: 'TI', password_hash: 'no' }],
  });
  const server = app.listen(0);
  t.after(() => server.close());
  const base = `http://127.0.0.1:${server.address().port}`;

  const r1 = await fetch(`${base}/api/categories?search=Conectividad`);
  assert.equal(r1.status, 200);
  assert.deepEqual((await r1.json()).data, [{ id: 3, nombre: 'Conectividad', descripcion: 'Red, Wi-Fi y VPN' }]);
  assert.match(queries[0].sql, /WHERE nombre LIKE \?/);

  const r2 = await fetch(`${base}/api/users?area=TI`);
  assert.equal(r2.status, 200);
  assert.deepEqual((await r2.json()).data, [{ id: 1, nombre: 'Ana Pérez', correo: 'ana@empresa.com', area: 'TI' }]);

  const r3 = await fetch(`${base}/api/catalogs/constants`);
  assert.equal(r3.status, 200);
  const b3 = await r3.json();
  assert.deepEqual(b3.data.estados.map((e) => e.key), LISTA_ESTADOS_INCIDENTE);
  assert.deepEqual(b3.data.prioridades.map((p) => p.key), PRIORIDADES);

  const r4 = await fetch(`${base}/api/categories?search=${'a'.repeat(101)}`);
  assert.equal(r4.status, 400);
});
