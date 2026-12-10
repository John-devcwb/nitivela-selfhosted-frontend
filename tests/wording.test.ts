import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

test('textos visíveis sem travessão nem meio travessão', () => {
  const files = [
    ...readdirSync('src/i18n').filter((f) => f.endsWith('.json')).map((f) => `src/i18n/${f}`),
    'src/pages/Import.tsx',
    'src/pages/Debts.tsx',
  ];
  for (const file of files) {
    const text = readFileSync(file, 'utf8');
    assert.ok(!text.includes('—'), `${file} tem travessão`);
    assert.ok(!text.includes('–'), `${file} tem meio travessão`);
  }
});

test('onboarding em linguagem simples, sem frase feita', () => {
  const pt = JSON.parse(readFileSync('src/i18n/pt-BR.json', 'utf8'));
  const joined = [
    pt.onboardingStep1Description,
    pt.onboardingStep1Motivational,
    pt.onboardingStep3Description,
    pt.onboardingStep4Description,
    pt.onboardingStep5Description,
    pt.onboardingStep6Description,
    pt.onboardingStep8Title,
    pt.onboardingStep8Description,
  ].join(' ');
  assert.ok(!/transformar|jornada|controle total|🚀|🎉/.test(joined), joined);
});
