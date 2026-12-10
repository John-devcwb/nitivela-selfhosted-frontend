import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { resolveApiBaseUrl } from '../src/utils/apiBase.js';

test('login local: base da API sem .env é o backend local', () => {
  assert.equal(resolveApiBaseUrl({}), 'http://localhost:3000');
  assert.equal(resolveApiBaseUrl({ VITE_API_BASE_URL: '' }), 'http://localhost:3000');
  assert.equal(
    resolveApiBaseUrl({ VITE_API_BASE_URL: 'http://localhost:3000/' }),
    'http://localhost:3000',
  );
  const api = readFileSync('src/utils/api.ts', 'utf8');
  const localAuth = readFileSync('src/utils/localAuth.ts', 'utf8');
  assert.match(api, /resolveApiBaseUrl\(import\.meta\.env\)/);
  assert.match(localAuth, /resolveApiBaseUrl\(import\.meta\.env\)/);
});

test('login local: botão Google não aparece sem config Firebase', () => {
  const login = readFileSync('src/pages/Login.tsx', 'utf8');
  assert.match(login, /hasFirebaseConfig\(import\.meta\.env\)/);
  assert.match(login, /SOCIAL_LOGIN_ENABLED &&/);
});

test('sem resíduos visíveis do produto original (lojas, comunidade, outros apps)', () => {
  const visibleFiles = [
    'index.html',
    'src/pages/LandingPage.tsx',
    'src/pages/Login.tsx',
    'src/pages/Support.tsx',
    'src/pages/Settings.tsx',
    'src/components/Layout.tsx',
    'src/components/MobileBanner.tsx',
    'src/components/WhatsNewModal.tsx',
    'src/constants/links.ts',
    'src/seo/pageMeta.ts',
    'public/.well-known/apple-app-site-association',
    'public/.well-known/assetlinks.json',
  ];
  const forbidden =
    /Agora no iPhone|Now on iPhone|landingNowOnIphone|apps\.apple\.com|play\.google\.com|app\.recta|oprimo|PRIMODEV|discord\.gg|ask\.oprimo/i;
  for (const file of visibleFiles) {
    assert.doesNotMatch(readFileSync(file, 'utf8'), forbidden, file);
  }
  for (const file of readdirSync('src/i18n')) {
    const dict = JSON.parse(readFileSync(`src/i18n/${file}`, 'utf8'));
    for (const [key, value] of Object.entries(dict)) {
      if (typeof value === 'string') {
        assert.doesNotMatch(
          value,
          /App Store|Google Play|oprimo/i,
          `${file}:${key}`,
        );
      }
    }
    assert.equal('landingNowOnIphone' in dict, false, file);
  }
});
