import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('primeira tela: modal de novidades herdado nao aparece ao entrar', () => {
  const dashboard = readFileSync('src/pages/Dashboard.tsx', 'utf8');
  assert.doesNotMatch(dashboard, /WhatsNewModal/);
  assert.doesNotMatch(dashboard, /showWhatsNewModal/);
  // O onboarding de intencao continua sendo a orientacao de entrada.
  assert.match(dashboard, /<IntentOnboarding/);
});
