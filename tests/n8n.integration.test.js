import test from 'node:test';
import assert from 'node:assert/strict';

process.env.N8N_WEBHOOK_URL ??= 'http://localhost:5678/webhook/';
process.env.N8N_WEBHOOK_SECRET ??= 'secreto-prueba-local';
// articleIndexing.service.js importa el pool de MySQL, que exige DB_USER. El
// pool es perezoso: no abre conexiones hasta la primera consulta, y estas
// pruebas usan una base de datos simulada.
process.env.DB_USER ??= 'root';
process.env.JWT_SECRET ??= 'secreto-prueba-local';

const { cargarConfiguracionIA } = await import('../src/config/ai.config.js');
const { ClienteN8n } = await import('../src/integrations/n8n.client.js');
const { mapearArticuloAContrato } = await import('../src/integrations/n8n.mapper.js');
const {
  ErrorBaseVectorial,
  ErrorConexionN8n,
  ErrorGeneracionRespuesta,
  ErrorRespuestaInvalidaN8n,
  ErrorServicioEmbeddings,
  ErrorSolicitudInvalidaN8n,
  ErrorTiempoAgotadoN8n,
} = await import('../src/integrations/n8n.errors.js');
const { ServicioIndexacionArticulos } = await import('../src/services/articleIndexing.service.js');

function crearRespuestaSimulada(status, cuerpo, { textoCrudo = null } = {}) {
  return {
    ok: status >= 200 && status < 300,
    status,
    async json() {
      if (textoCrudo !== null) {
        return JSON.parse(textoCrudo);
      }
      return cuerpo;
    },
  };
}

const ARTICULO_BASE = {
  articleId: 12,
  title: 'Sin conexion a internet',
  category: 'Conectividad',
  problem: 'El equipo no navega',
  symptoms: 'Icono de red con advertencia',
  cause: 'DNS incorrecto',
  solution: 'Renovar IP y configurar DNS',
  status: 'active',
  verified: true,
};

test('cargarConfiguracionIA valida obligatorias, quita barra final y congela el objeto', () => {
  const cfg = cargarConfiguracionIA({
    N8N_WEBHOOK_URL: 'http://localhost:5678/webhook///',
    N8N_WEBHOOK_SECRET: 'mi-secreto-oculto',
  });
  assert.equal(cfg.urlBase, 'http://localhost:5678/webhook');
  assert.equal(cfg.tiempoEsperaMs, 30000);
  assert.equal(cfg.umbralSimilitud, 0.75);
  assert.equal(cfg.topK, 5);
  assert.equal(Object.isFrozen(cfg), true);

  assert.throws(
    () => cargarConfiguracionIA({ N8N_WEBHOOK_URL: 'http://localhost:5678/webhook' }),
    /N8N_WEBHOOK_SECRET/
  );
});

test('cada metodo envia URL, encabezados y cuerpo correctos', async () => {
  const llamadas = [];
  const fetchSimulado = async (url, opciones) => {
    llamadas.push({ url, opciones });
    if (url.endsWith('/index-article')) {
      return crearRespuestaSimulada(200, { status: 'indexed', articleId: 12, contentHash: 'abc123' });
    }
    if (url.endsWith('/semantic-search')) {
      return crearRespuestaSimulada(200, { status: 'ok', results: [{ articleId: 12, similarity: 0.88 }] });
    }
    return crearRespuestaSimulada(200, { status: 'ok', answer: 'Solucion', steps: ['Paso 1'], sources: [] });
  };

  const cliente = new ClienteN8n({
    urlBase: 'http://localhost:5678/webhook/',
    secreto: 'clave-test',
    tiempoEsperaMs: 5000,
    fetchImpl: fetchSimulado,
  });

  const r1 = await cliente.indexarArticulo(ARTICULO_BASE);
  const r2 = await cliente.buscarSemantico({ query: 'sin internet', topK: 5, threshold: 0.75 });
  const r3 = await cliente.consultarAsistenteRag({ query: 'sin internet', topK: 3, threshold: 0.7 });

  assert.equal(r1.status, 'indexed');
  assert.equal(r2.status, 'ok');
  assert.equal(r3.status, 'ok');

  assert.equal(llamadas[0].url, 'http://localhost:5678/webhook/index-article');
  assert.equal(llamadas[1].url, 'http://localhost:5678/webhook/semantic-search');
  assert.equal(llamadas[2].url, 'http://localhost:5678/webhook/rag-assist');

  for (const llamada of llamadas) {
    assert.equal(llamada.opciones.method, 'POST');
    assert.equal(llamada.opciones.headers['Content-Type'], 'application/json');
    assert.equal(llamada.opciones.headers['X-Webhook-Secret'], 'clave-test');
  }
  assert.deepEqual(JSON.parse(llamadas[0].opciones.body), ARTICULO_BASE);
  assert.deepEqual(JSON.parse(llamadas[1].opciones.body), { query: 'sin internet', topK: 5, threshold: 0.75 });
});

test('devuelve tal cual indexed, unchanged, removed, ok y no_results', async () => {
  const casos = [
    ['indexarArticulo', ARTICULO_BASE, { status: 'indexed', articleId: 12, contentHash: 'h1' }],
    ['indexarArticulo', ARTICULO_BASE, { status: 'unchanged', articleId: 12, contentHash: 'h1' }],
    ['indexarArticulo', { ...ARTICULO_BASE, status: 'inactive' }, { status: 'removed', articleId: 12 }],
    ['buscarSemantico', { query: 'red', topK: 4, threshold: 0.7 }, { status: 'ok', results: [] }],
    ['buscarSemantico', { query: 'cafe', topK: 4, threshold: 0.8 }, { status: 'no_results', results: [] }],
    ['consultarAsistenteRag', { query: 'cafe', topK: 4, threshold: 0.8 }, { status: 'no_results', answer: null, steps: [], sources: [] }],
  ];

  for (const [metodo, entrada, esperado] of casos) {
    const cliente = new ClienteN8n({
      urlBase: 'http://localhost:5678/webhook',
      secreto: 'clave',
      tiempoEsperaMs: 5000,
      fetchImpl: async () => crearRespuestaSimulada(200, esperado),
    });
    const resultado = await cliente[metodo](entrada);
    assert.deepEqual(resultado, esperado);
  }
});

test('mapea errores 400, 502 embeddings, 502 generacion y 503 a su clase', async () => {
  const casosError = [
    [400, { status: 'error', code: 'INVALID_REQUEST', message: 'Invalido' }, ErrorSolicitudInvalidaN8n, 'INVALID_REQUEST'],
    [502, { status: 'error', code: 'EMBEDDING_FAILED', message: 'Fallo emb' }, ErrorServicioEmbeddings, 'EMBEDDING_FAILED'],
    [502, { status: 'error', code: 'GENERATION_FAILED', message: 'Fallo gen' }, ErrorGeneracionRespuesta, 'GENERATION_FAILED'],
    [503, { status: 'error', code: 'VECTOR_DB_UNAVAILABLE', message: 'Qdrant caido' }, ErrorBaseVectorial, 'VECTOR_DB_UNAVAILABLE'],
  ];

  for (const [http, cuerpo, ClaseEsperada, codigoEsperado] of casosError) {
    const cliente = new ClienteN8n({
      urlBase: 'http://localhost:5678/webhook',
      secreto: 'clave',
      tiempoEsperaMs: 5000,
      fetchImpl: async () => crearRespuestaSimulada(http, cuerpo),
    });

    await assert.rejects(
      () => cliente.consultarAsistenteRag({ query: 'fallo red', topK: 5, threshold: 0.75 }),
      (err) => err instanceof ClaseEsperada && err.code === codigoEsperado
    );
  }
});

test('maneja timeout, JSON malformado y estado fuera de contrato', async () => {
  const clienteTimeout = new ClienteN8n({
    urlBase: 'http://localhost:5678/webhook',
    secreto: 'clave',
    tiempoEsperaMs: 25,
    fetchImpl: (_url, { signal }) =>
      new Promise((_resolve, reject) => {
        signal.addEventListener('abort', () => reject(Object.assign(new Error('Aborted'), { name: 'AbortError' })));
      }),
  });
  await assert.rejects(
    () => clienteTimeout.buscarSemantico({ query: 'red', topK: 5, threshold: 0.75 }),
    ErrorTiempoAgotadoN8n
  );

  const clienteJsonMalo = new ClienteN8n({
    urlBase: 'http://localhost:5678/webhook',
    secreto: 'clave',
    tiempoEsperaMs: 5000,
    fetchImpl: async () => crearRespuestaSimulada(200, null, { textoCrudo: '<html>error</html>' }),
  });
  await assert.rejects(
    () => clienteJsonMalo.buscarSemantico({ query: 'red', topK: 5, threshold: 0.75 }),
    ErrorRespuestaInvalidaN8n
  );

  const clienteEstadoRaro = new ClienteN8n({
    urlBase: 'http://localhost:5678/webhook',
    secreto: 'clave',
    tiempoEsperaMs: 5000,
    fetchImpl: async () => crearRespuestaSimulada(200, { status: 'desconocido' }),
  });
  await assert.rejects(
    () => clienteEstadoRaro.buscarSemantico({ query: 'red', topK: 5, threshold: 0.75 }),
    ErrorRespuestaInvalidaN8n
  );
});

test('precondiciones rechazan entradas invalidas sin llamar a n8n', async () => {
  let invocaciones = 0;
  const cliente = new ClienteN8n({
    urlBase: 'http://localhost:5678/webhook',
    secreto: 'clave',
    tiempoEsperaMs: 5000,
    fetchImpl: async () => {
      invocaciones += 1;
      return crearRespuestaSimulada(200, { status: 'ok' });
    },
  });

  await assert.rejects(() => cliente.buscarSemantico({ query: '   ', topK: 5, threshold: 0.75 }), ErrorSolicitudInvalidaN8n);
  await assert.rejects(() => cliente.buscarSemantico({ query: 'red', topK: 2, threshold: 0.75 }), ErrorSolicitudInvalidaN8n);
  await assert.rejects(() => cliente.buscarSemantico({ query: 'red', topK: 6, threshold: 0.75 }), ErrorSolicitudInvalidaN8n);
  await assert.rejects(() => cliente.consultarAsistenteRag({ query: 'red', topK: 5, threshold: 1.5 }), ErrorSolicitudInvalidaN8n);
  await assert.rejects(() => cliente.indexarArticulo({ ...ARTICULO_BASE, status: 'borrador' }), ErrorSolicitudInvalidaN8n);
  assert.equal(invocaciones, 0);
});

test('mapearArticuloAContrato devuelve exactamente los campos del contrato', () => {
  const resultado = mapearArticuloAContrato({
    id: 12,
    titulo: ' Sin internet ',
    categoria_nombre: 'Conectividad',
    problema: 'No navega',
    sintomas: 'Sin red',
    causa: 'DNS',
    solucion: 'Reiniciar',
    estado: 'PUBLICADO',
    verificado: 1,
  });

  assert.deepEqual(Object.keys(resultado).sort(), [
    'articleId',
    'category',
    'cause',
    'problem',
    'solution',
    'status',
    'symptoms',
    'title',
    'verified',
  ]);
  assert.deepEqual(resultado, {
    articleId: 12,
    title: 'Sin internet',
    category: 'Conectividad',
    problem: 'No navega',
    symptoms: 'Sin red',
    cause: 'DNS',
    solution: 'Reiniciar',
    status: 'active',
    verified: true,
  });
});

test('distingue el timeout de un fallo de conexion', async () => {
  const comun = { urlBase: 'http://localhost:5678/webhook', secreto: 'clave' };
  const consulta = { query: 'red', topK: 5, threshold: 0.75 };

  // Abortado por nuestro temporizador -> 504 N8N_TIMEOUT
  const clienteTimeout = new ClienteN8n({
    ...comun,
    tiempoEsperaMs: 25,
    fetchImpl: (_url, { signal }) =>
      new Promise((_resolve, reject) => {
        signal.addEventListener('abort', () => reject(Object.assign(new Error('Aborted'), { name: 'AbortError' })));
      }),
  });
  await assert.rejects(() => clienteTimeout.buscarSemantico(consulta), (error) => {
    assert.ok(error instanceof ErrorTiempoAgotadoN8n);
    assert.equal(error.status, 504);
    assert.equal(error.code, 'N8N_TIMEOUT');
    return true;
  });

  // n8n apagado: conexion rechazada -> 502 N8N_UNAVAILABLE, no un timeout
  const clienteCaido = new ClienteN8n({
    ...comun,
    tiempoEsperaMs: 5000,
    fetchImpl: async () => {
      throw Object.assign(new TypeError('fetch failed'), { cause: { code: 'ECONNREFUSED' } });
    },
  });
  await assert.rejects(() => clienteCaido.buscarSemantico(consulta), (error) => {
    assert.ok(error instanceof ErrorConexionN8n, 'deberia ser ErrorConexionN8n y no ErrorTiempoAgotadoN8n');
    assert.ok(!(error instanceof ErrorTiempoAgotadoN8n));
    assert.equal(error.status, 502);
    assert.equal(error.code, 'N8N_UNAVAILABLE');
    return true;
  });
});

test('las sobreescrituras validadas se aplican sobre el contrato', async () => {
  const FILA = {
    id: 12,
    titulo: ' Sin internet ',
    categoria_nombre: 'Conectividad',
    problema: 'No navega',
    sintomas: 'Sin red',
    causa: 'DNS',
    solucion: 'Reiniciar',
    estado: 'BORRADOR',
    verificado: 0,
  };
  const enviados = [];
  const servicio = new ServicioIndexacionArticulos({
    clienteN8n: {
      async indexarArticulo(payload) {
        enviados.push(payload);
        return { status: 'indexed' };
      },
    },
    baseDatos: { async execute() { return [[FILA]]; } },
  });

  // Sin sobreescrituras: manda lo que dice la fila (BORRADOR -> inactive)
  await servicio.indexarPorId(12);
  assert.equal(enviados[0].title, 'Sin internet');
  assert.equal(enviados[0].status, 'inactive');
  assert.equal(enviados[0].verified, false);

  // Con sobreescrituras: deben ganarle a la fila
  await servicio.indexarPorId(12, {
    title: 'Titulo corregido',
    status: 'active',
    verified: true,
    solution: 'Renovar IP',
  });
  const payload = enviados[1];
  assert.equal(payload.title, 'Titulo corregido');
  assert.equal(payload.status, 'active');
  assert.equal(payload.verified, true);
  assert.equal(payload.solution, 'Renovar IP');
  // Lo que no se sobreescribe se conserva de la fila
  assert.equal(payload.problem, 'No navega');
  assert.equal(payload.category, 'Conectividad');
  assert.equal(payload.articleId, 12);
  // Y no se cuelan claves fuera del contrato
  assert.deepEqual(Object.keys(payload).sort(), [
    'articleId', 'category', 'cause', 'problem', 'solution', 'status', 'symptoms', 'title', 'verified',
  ]);
});
