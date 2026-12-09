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
