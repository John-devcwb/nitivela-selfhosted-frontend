import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

test('navegação principal tem item Importar para /app/import', () => {
  const layout = readFileSync('src/components/Layout.tsx', 'utf8');
  assert.match(layout, /path: "\/app\/import", label: t\.importNav/);
});

test('importNav traduzido nos 8 locales', () => {
  const files = readdirSync('src/i18n').filter((f) => f.endsWith('.json'));
  assert.equal(files.length, 8);
  for (const file of files) {
    const dict = JSON.parse(readFileSync(`src/i18n/${file}`, 'utf8'));
    assert.equal(typeof dict.importNav, 'string', file);
    assert.ok(dict.importNav.length > 0, file);
  }
});

test('página de importação tem upload rotulado e visível', () => {
  const page = readFileSync('src/pages/Import.tsx', 'utf8');
  assert.match(page, /Arquivo da fatura/);
  assert.match(page, /type="file"/);
});
