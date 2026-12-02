process.env.DB_USER = process.env.DB_USER || 'test_user';
process.env.N8N_WEBHOOK_URL = process.env.N8N_WEBHOOK_URL || 'http://localhost:5678/webhook';
process.env.N8N_WEBHOOK_SECRET = process.env.N8N_WEBHOOK_SECRET || 'test-webhook-secret';

import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';

const { createKnowledgeRepository } = await import('../src/repositories/knowledge.repository.js');
const { createKnowledgeService } = await import('../src/services/knowledge.service.js');
const { createKnowledgeController } = await import('../src/controllers/knowledge.controller.js');
const { crearClienteN8n } = await import('../src/integrations/n8n.client.js');
const { validate } = await import('../src/middlewares/validate.middleware.js');
const { errorHandler } = await import('../src/middlewares/error.middleware.js');
const {
  articleIdDto,
  listKnowledgeDto,
  normalizeArticleBody,
  toggleActiveDto,
  toggleVerifiedDto,
  upsertArticleDto,
} = await import('../src/dtos/knowledge.dto.js');

function buildKnowledgeTestApp() {
  const articles = [
    {
      id: 1,
      titulo: 'Error 809 al conectar a la VPN corporativa',
      problema: 'La VPN no logra establecer túnel con el servidor.',
      sintomas: 'Error 809 tras esperar 30 segundos.',
      causa: 'Puertos UDP 500 y 4500 bloqueados.',
      solucion: '1. Validar conexión. 2. Permitir UDP 500/4500.',
      categoria_id: 3,
      categoria: 'Conectividad',
      estado: 'PUBLICADO',
      activo: 1,
      verificado: 1,
      fecha: '2026-11-28T10:00:00Z',
      fecha_actualizacion: '2026-11-28T10:00:00Z',
    },
    {
      id: 2,
      titulo: 'Monitor externo sin señal por HDMI o estación USB-C',
      problema: 'No detecta pantalla secundaria tras suspender el equipo.',
      sintomas: 'Pantalla negra sin señal al conectar dock USB-C.',
      causa: 'Controlador de video o puerto Thunderbolt suspendido.',
      solucion: '1. Reconectar cable. 2. Usar Win+P y reiniciar dock.',
      categoria_id: 2,
      categoria: 'Hardware',
      estado: 'PUBLICADO',
      activo: 1,
      verificado: 1,
      fecha: '2026-11-28T11:00:00Z',
      fecha_actualizacion: '2026-11-28T11:00:00Z',
    },
  ];
  let nextId = 3;

  const fakePool = {
    async query(sql, params = []) {
      if (sql.includes('SELECT 1 FROM categoria WHERE id = ?')) {
        return [params[0] === 3 ? [{ 1: 1 }] : []];
      }
      if (sql.includes('FROM articulo_conocimiento a') && sql.includes('WHERE a.id = ?')) {
        const found = articles.find((a) => a.id === Number(params[0]));
        return [found ? [found] : []];
      }
      if (sql.includes('FROM articulo_conocimiento a')) {
        const onlyEligible = sql.includes('a.activo = 1 AND a.verificado = 1');
        const list = onlyEligible ? articles.filter((a) => a.activo === 1 && a.verificado === 1) : articles;
        return [list];
      }
      if (sql.startsWith('INSERT INTO articulo_conocimiento')) {
        const [titulo, problema, sintomas, causa, solucion, categoria_id, estado] = params;
        const created = {
          id: nextId++,
          titulo,
          problema,
          sintomas,
          causa,
          solucion,
          categoria_id,
          categoria: 'Conectividad',
          estado,
          activo: 0,
          verificado: 0,
          fecha: '2026-12-01T10:00:00Z',
          fecha_actualizacion: '2026-12-01T10:00:00Z',
        };
        articles.push(created);
        return [{ insertId: created.id }];
      }
      if (sql.includes('SET activo = ?, verificado = ?, estado = ?')) {
        const [activo, verificado, estado, id] = params;
        const item = articles.find((a) => a.id === Number(id));
        if (item) {
          item.activo = activo;
          item.verificado = verificado;
          item.estado = estado;
        }
        return [{ affectedRows: 1 }];
      }
      return [[]];
    },
  };

  const sentToN8n = [];
  const fakeFetch = async (url, init) => {
    const body = JSON.parse(init.body);
    sentToN8n.push({ url, headers: init.headers, body });
    let status = 'removed';
    if (body.status === 'active' && body.verified) {
      status = body.articleId === 2 ? 'unchanged' : 'indexed';
    }
    return { ok: true, status: 200, async json() { return { status }; } };
  };

  const clienteN8n = crearClienteN8n({
    urlBase: 'http://localhost:5678/webhook',
    secreto: 'sec-test-123',
    tiempoEsperaMs: 5000,
    fetchImpl: fakeFetch,
  });

  const repo = createKnowledgeRepository(fakePool);
  const service = createKnowledgeService(repo, { clienteN8n });
  const ctrl = createKnowledgeController(service);

  const app = express();
  app.use(express.json());
  app.get('/api/knowledge', validate(listKnowledgeDto), ctrl.list);
  app.get('/api/knowledge/eligible', ctrl.listEligible);
  app.post('/api/knowledge/reindex', ctrl.reindex);
  app.get('/api/knowledge/:id', validate(articleIdDto), ctrl.getById);
  app.post('/api/knowledge', normalizeArticleBody, validate(upsertArticleDto), ctrl.create);
  app.patch('/api/knowledge/:id/active', normalizeArticleBody, validate(toggleActiveDto), ctrl.setActive);
  app.patch('/api/knowledge/:id/verify', normalizeArticleBody, validate(toggleVerifiedDto), ctrl.setVerified);
  app.use(errorHandler);
  return { app, sentToN8n };
}

test('W-05 knowledge: DTO validate.middleware, Prueba 6 y triggerReindex con ClienteN8n + mapper', async (t) => {
  const { app, sentToN8n } = buildKnowledgeTestApp();
  const server = app.listen(0);
  t.after(() => server.close());
  const base = `http://127.0.0.1:${server.address().port}`;

  const bad = await fetch(`${base}/api/knowledge`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ title: 'abc' }),
  });
  assert.equal(bad.status, 400);

  // Crear articulo #3 (inactivo y sin verificar por defecto)
  const createdRes = await fetch(`${base}/api/knowledge`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      title: 'DNS interno inaccesible en VPN',
      problem: 'No resuelve nombres internos conectado a VPN.',
      symptoms: 'Responde por IP pero falla por hostname.',
      cause: 'Sufijo DNS no propagado en interfaz virtual.',
      solution: '1. Verificar sufijo DNS. 2. Ejecutar ipconfig /flushdns.',
      category_id: 3,
    }),
  });
  assert.equal(createdRes.status, 201);
  const created = (await createdRes.json()).data;
  assert.equal(created.id, 3);
  assert.equal(created.elegible, false);

  await fetch(`${base}/api/knowledge/3/active`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ active: true }),
  });
  assert.deepEqual((await (await fetch(`${base}/api/knowledge/eligible`)).json()).data.map((a) => a.id), [1, 2]);

  await fetch(`${base}/api/knowledge/3/verify`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ verified: true }),
  });
  assert.deepEqual((await (await fetch(`${base}/api/knowledge/eligible`)).json()).data.map((a) => a.id), [1, 2, 3]);

  // Prueba 6: desactivar #1 -> excluido de /eligible y enviado como status='inactive' para removed en Qdrant
  const deact = await fetch(`${base}/api/knowledge/1/active`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ active: false }),
  });
  assert.equal((await deact.json()).data.elegible, false);
  assert.deepEqual((await (await fetch(`${base}/api/knowledge/eligible`)).json()).data.map((a) => a.id), [2, 3]);

  // triggerReindex(): llama uno por uno a crearClienteN8n().indexarArticulo(mapearArticuloAContrato(fila))
  const reindex = await fetch(`${base}/api/knowledge/reindex`, { method: 'POST' });
  assert.equal(reindex.status, 200);
  const rBody = await reindex.json();
  assert.equal(rBody.data.total, 3);
  assert.equal(rBody.data.indexed, 1);
  assert.equal(rBody.data.unchanged, 1);
  assert.equal(rBody.data.removed, 1);
  assert.equal(rBody.data.failed, 0);

  assert.equal(sentToN8n.length, 3);
  for (const call of sentToN8n) {
    assert.equal(call.url, 'http://localhost:5678/webhook/index-article');
    assert.equal(call.headers['X-Webhook-Secret'], 'sec-test-123');
    assert.deepEqual(Object.keys(call.body).sort(), [
      'articleId', 'category', 'cause', 'problem', 'solution', 'status', 'symptoms', 'title', 'verified',
    ]);
  }
  assert.equal(sentToN8n.find((x) => x.body.articleId === 1).body.status, 'inactive');
  assert.equal(sentToN8n.find((x) => x.body.articleId === 2).body.status, 'active');
  assert.equal(sentToN8n.find((x) => x.body.articleId === 3).body.status, 'active');
  assert.equal(sentToN8n.find((x) => x.body.articleId === 3).body.category, 'Conectividad');
});
