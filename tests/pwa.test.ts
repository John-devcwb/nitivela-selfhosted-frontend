import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const manifest = JSON.parse(readFileSync('public/site.webmanifest', 'utf8'));
const sw = readFileSync('public/sw.js', 'utf8');
const indexHtml = readFileSync('index.html', 'utf8');

test('REC-020 PWA: installable manifest under the Nitivela name', () => {
  assert.match(manifest.name, /Nitivela/);
  assert.equal(manifest.short_name, 'Nitivela');
  assert.equal(manifest.display, 'standalone');
  assert.ok(manifest.start_url);
  const sizes = manifest.icons.map((i: any) => i.sizes);
  assert.ok(sizes.includes('192x192') && sizes.includes('512x512'));
});

test('REC-020 PWA: service worker never caches financial app routes', () => {
  for (const route of ['/app/transactions', '/app/accounts', '/app/debts', '/app/import']) {
    assert.ok(sw.includes(route), route);
  }
  assert.match(sw, /nitivela-/);
});

test('REC-021 mobile: viewport allows zoom (accessibility)', () => {
  assert.doesNotMatch(indexHtml, /user-scalable=no/);
  assert.doesNotMatch(indexHtml, /maximum-scale=1/);
});

test('identidade visível é Nitivela, sem Recta nos arquivos-chave', () => {
  const keyFiles = [
    'index.html',
    'public/site.webmanifest',
    'public/robots.txt',
    'public/sitemap.xml',
    'src/seo/pageMeta.ts',
    'src/pages/LandingPage.tsx',
  ];
  for (const file of keyFiles) {
    const content = readFileSync(file, 'utf8');
    assert.doesNotMatch(content.replaceAll('RectaMark', ''), /Recta|recta\.app/, file);
  }
  assert.match(indexHtml, /<title>Nitivela/);
  const locales = ['ar-SA', 'en-US', 'es-ES', 'fr-FR', 'ja-JP', 'pt-BR', 'ru-RU', 'zh-CN'];
  for (const locale of locales) {
    const dict = JSON.parse(readFileSync(`src/i18n/${locale}.json`, 'utf8'));
    for (const [key, value] of Object.entries(dict)) {
      if (typeof value === 'string') {
        assert.doesNotMatch(value, /Recta/, `${locale}:${key}`);
      }
    }
  }
});

test('PWA instalado: navegação SPA cai para o app shell, sem tela branca offline', () => {
  assert.match(sw, /request\.mode === 'navigate'/);
  assert.match(sw, /caches\.match\('\/index\.html'\)/);
  // index.html não pode ser cache-first (HTML velho aponta para assets que não existem)
  assert.doesNotMatch(sw, /endsWith\('\/index\.html'\)/);
});

test('dev/localhost: service worker antigo é removido, não registrado', () => {
  const main = readFileSync('src/main.tsx', 'utf8');
  assert.match(main, /import\.meta\.env\.DEV/);
  assert.match(main, /getRegistrations\(\)/);
  assert.match(main, /unregister\(\)/);
});
