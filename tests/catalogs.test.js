import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { createCatalogsRepository } from '../src/repositories/catalogs.repository.js';
import { createCatalogsService } from '../src/services/catalogs.service.js';
import { createCatalogsController } from '../src/controllers/catalogs.controller.js';
import { listCatalogsQueryDto } from '../src/dtos/catalogs.dto.js';
import { errorHandler } from '../src/middlewares/error.middleware.js';
import { INCIDENT_STATUS_VALUES, INCIDENT_PRIORITY_VALUES } from '../src/constants/incident.constants.js';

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
  app.get('/api/v1/categories', listCatalogsQueryDto, ctrl.getCategories);
  app.get('/api/v1/users', listCatalogsQueryDto, ctrl.getUsers);
  app.get('/api/v1/catalogs/constants', ctrl.getConstants);
  app.use(errorHandler);
  return { app, queries };
}

test('W-04 catalogs: lista categorias, usuarios y constantes', async (t) => {
  const { app, queries } = buildTestApp({
    categories: [{ id: 1, nombre: 'VPN', descripcion: 'Acceso remoto', extra: 'oculto' }],
    users: [{ id: 10, nombre: 'Ana Pérez', correo: 'ana@empresa.com', area: 'TI', secreto: 'x' }],
  });
  const server = app.listen(0);
  t.after(() => server.close());
  const base = `http://127.0.0.1:${server.address().port}`;

  const r1 = await fetch(`${base}/api/v1/categories?search=VPN`);
  assert.equal(r1.status, 200);
  const b1 = await r1.json();
  assert.deepEqual(b1.data, [{ id: 1, nombre: 'VPN', descripcion: 'Acceso remoto' }]);
  assert.match(queries[0].sql, /WHERE nombre LIKE \?/);

  const r2 = await fetch(`${base}/api/v1/users?area=TI`);
  assert.equal(r2.status, 200);
  const b2 = await r2.json();
  assert.deepEqual(b2.data, [{ id: 10, nombre: 'Ana Pérez', correo: 'ana@empresa.com', area: 'TI' }]);

  const r3 = await fetch(`${base}/api/v1/catalogs/constants`);
  assert.equal(r3.status, 200);
  const b3 = await r3.json();
  assert.deepEqual(b3.data.estados.map((e) => e.key), INCIDENT_STATUS_VALUES);
  assert.deepEqual(b3.data.prioridades.map((p) => p.key), INCIDENT_PRIORITY_VALUES);

  const longSearch = 'a'.repeat(101);
  const r4 = await fetch(`${base}/api/v1/categories?search=${longSearch}`);
  assert.equal(r4.status, 400);
});
