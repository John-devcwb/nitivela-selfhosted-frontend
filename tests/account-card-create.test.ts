import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createCreditCardSchema } from '../src/utils/creditCardForm';

const t = {
  nameRequired: 'nome',
  nameTooLong: 'longo',
  invalidColor: 'cor',
  cardLimitMustBePositive: 'limite',
  availableLimitNegative: 'disponivel',
  dueDayMin: 'min',
  dueDayMax: 'max',
};

test('cartão só com nome: campos opcionais vazios (NaN) não bloqueiam a criação', () => {
  const schema = createCreditCardSchema(t);
  const parsed = schema.parse({
    name: 'Cartão Teste',
    color: '#3b82f6',
    balance: NaN,
    creditLimit: NaN,
    availableLimit: NaN,
    dueDay: NaN,
    bestDayOffset: NaN,
  });
  assert.equal(parsed.name, 'Cartão Teste');
  assert.equal(parsed.creditLimit, undefined);
  assert.equal(parsed.dueDay, undefined);
  assert.equal(parsed.balance, undefined);
});

test('cartão com limite e vencimento válidos continua aceito', () => {
  const schema = createCreditCardSchema(t);
  const parsed = schema.parse({
    name: 'Cartão Teste',
    color: '#3b82f6',
    creditLimit: 1000,
    dueDay: 10,
    bestDayOffset: 7,
  });
  assert.equal(parsed.creditLimit, 1000);
  assert.equal(parsed.dueDay, 10);
});

test('onboarding pode ser dispensado para não bloquear contas/cartões', () => {
  const modal = readFileSync('src/components/OnboardingModal.tsx', 'utf8');
  assert.match(modal, /handleDismiss/);
  assert.match(modal, /aria-label=\{t\.close\}/);
});

test('importar sem conta/cartão orienta a criar antes da prévia', () => {
  const page = readFileSync('src/pages/Import.tsx', 'utf8');
  assert.match(page, /accountList\.length === 0/);
  assert.match(page, /\/app\/accounts/);
  assert.match(page, /\/app\/credit-cards/);
});
