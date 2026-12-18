import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const read = (file: string) => readFileSync(file, 'utf8');

function filesUnder(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? filesUnder(path) : [path];
  });
}

test('marca nova: fita contínua própria, sem geometria ou nome da marca antiga', () => {
  assert.equal(existsSync('src/components/NitivelaMark.tsx'), true);
  assert.equal(existsSync('src/components/RectaMark.tsx'), false);

  const mark = read('src/components/NitivelaMark.tsx');
  assert.match(mark, /Fita contínua/);
  assert.match(mark, /#0B3D42/);
  assert.match(mark, /#E9A94A/);
  assert.doesNotMatch(mark, /Recta|Equilíbrio|recta-mark/);

  const sourceFiles = [
    ...filesUnder('src'),
    'index.html',
    'public/site.webmanifest',
    'scripts/make-brand-icons.mjs',
    'tailwind.config.js',
  ].filter((file) => /\.(tsx?|css|html|json|py|js|webmanifest)$/.test(file));

  for (const file of sourceFiles) {
    const content = read(file);
    assert.doesNotMatch(content, /RectaMark|recta-mark-top|Equilíbrio mark|Marca do Recta/, file);
    assert.doesNotMatch(content, /#5B3DF5|#8F7BFF/i, file);
  }
});

test('marca nova: ícones e compartilhamento gerados da fita contínua', () => {
  const script = read('scripts/make-brand-icons.mjs');
  assert.match(script, /fita contínua/i);
  assert.doesNotMatch(script, /Recta|Equilíbrio|recta-ios/);

  for (const file of [
    'public/favicon-16x16.png',
    'public/favicon-32x32.png',
    'public/favicon.ico',
    'public/apple-touch-icon.png',
    'public/android-chrome-192x192.png',
    'public/android-chrome-512x512.png',
    'public/og.png',
  ]) {
    assert.ok(statSync(file).size > 100, file);
  }

  const manifest = JSON.parse(read('public/site.webmanifest'));
  assert.equal(manifest.theme_color, '#0B3D42');
  assert.match(read('index.html'), /content="#0B3D42"/);
});

test('gênero da marca em português é feminino', () => {
  const pt = JSON.parse(read('src/i18n/pt-BR.json'));
  assert.equal(pt.welcome, 'Bem-vinda à Nitivela!');
  assert.equal(pt.loginTitle, 'Entrar na Nitivela');
  assert.equal(pt.signupTitle, 'Criar conta na Nitivela');
  for (const [key, value] of Object.entries(pt)) {
    if (typeof value === 'string') {
      assert.doesNotMatch(value, /\b(o|do|no|ao) Nitivela\b/, `pt-BR:${key}`);
    }
  }
});
