import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const OFFICIAL_CATEGORIES = new Set([
  'Software',
  'Hardware',
  'Conectividad',
  'Aplicaciones',
  'Servicios informáticos',
  'Correo y colaboración',
  'Accesos y cuentas',
]);

test('W-06 migracion 002: agrega verificado compatible con MySQL 8.0 sin sintaxis MariaDB', () => {
  const migration = fs.readFileSync(
    path.resolve('sql/migrations/002_articulo_knowledge_fields.sql'),
    'utf8'
  );
  assert.match(migration, /ADD COLUMN verificado TINYINT\(1\) NOT NULL DEFAULT 0/);
  assert.match(migration, /ADD COLUMN activo TINYINT\(1\) NOT NULL DEFAULT 0/);
  assert.match(migration, /ADD COLUMN categoria_id INT UNSIGNED NULL/);
  assert.equal(/ADD COLUMN IF NOT EXISTS/i.test(migration), false);
});

test('W-06 seed: 03_articulos.sql contiene 30 articulos elegibles y 4 inactivos/no verificados (Prueba 6)', () => {
  const sql = fs.readFileSync(path.resolve('sql/seed/03_articulos.sql'), 'utf8');
  const re = /INSERT INTO articulo_conocimiento \(titulo, problema, sintomas, causa, solucion, categoria_id, estado, activo, verificado\)\s*SELECT\s*'([^']+)',\s*'([^']+)',\s*'([^']+)',\s*'([^']+)',\s*'([^']+)',\s*\(SELECT id FROM categoria WHERE nombre = '([^']+)' LIMIT 1\), '(PUBLICADO|BORRADOR|ARCHIVADO)', ([01]), ([01])\s*WHERE NOT EXISTS \(SELECT 1 FROM articulo_conocimiento WHERE titulo = '([^']+)'\);/g;

  const articles = new Map();
  let eligible = 0;
  let nonEligible = 0;
  let inactive = 0;
  let unverified = 0;

  let match;
  while ((match = re.exec(sql)) !== null) {
    const [, titulo, problema, sintomas, causa, solucion, categoria, estado, activoRaw, verificadoRaw, guard] = match;
    assert.equal(titulo, guard, `Mismatch en WHERE NOT EXISTS para ${titulo}`);
    assert.ok(OFFICIAL_CATEGORIES.has(categoria), `Categoria invalida: ${categoria}`);
    for (const part of [titulo, problema, sintomas, causa, solucion]) {
      assert.ok(part.trim().length >= 15, `Contenido insuficiente en ${titulo}`);
    }
    assert.equal(articles.has(titulo), false, `Articulo duplicado: ${titulo}`);

    const activo = Number(activoRaw);
    const verificado = Number(verificadoRaw);
    articles.set(titulo, { categoria, estado, activo, verificado });

    if (estado === 'PUBLICADO' && activo === 1 && verificado === 1) {
      eligible += 1;
    } else {
      nonEligible += 1;
    }
    if (activo === 0 || estado === 'ARCHIVADO') inactive += 1;
    if (verificado === 0) unverified += 1;
  }

  assert.equal(articles.size, 34);
  assert.equal(eligible, 30);
  assert.equal(nonEligible, 4);
  assert.ok(inactive >= 2, 'Debe incluir articulos inactivos/archivados para Prueba 6');
  assert.ok(unverified >= 2, 'Debe incluir articulos con verificado=0 para Prueba 6');

  const usedCats = new Set([...articles.values()].map((a) => a.categoria));
  assert.equal(usedCats.size, OFFICIAL_CATEGORIES.size);
});
