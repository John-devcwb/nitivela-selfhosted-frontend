import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { authErrorMessage, needsLocalSignupPassword } from '../src/utils/authError.js';

const messages = {
  signupInvalid: 'Confira o e-mail e use uma senha com pelo menos 12 caracteres.',
  signupExists: 'Este e-mail já tem conta. Faça login.',
  loginInvalid: 'E-mail ou senha incorretos. Confira e tente de novo.',
  tooMany: 'Muitas tentativas. Espere um pouco e tente de novo.',
  generic: 'Não consegui concluir. Tente de novo.',
};

test('cadastro local: senha de 6 a 11 caracteres é barrada antes de enviar', () => {
  assert.equal(needsLocalSignupPassword('123456', false), true);
  assert.equal(needsLocalSignupPassword('12345678901', false), true);
  assert.equal(needsLocalSignupPassword('123456789012', false), false);
  assert.equal(needsLocalSignupPassword('123456', true), false);
});

test('cadastro local: erro 400 vira orientação em português, sem código cru', () => {
  const err = { response: { status: 400 }, message: 'Request failed with status code 400' };
  assert.equal(authErrorMessage(err, false, messages), messages.signupInvalid);
  assert.equal(authErrorMessage({ response: { status: 409 } }, false, messages), messages.signupExists);
  assert.equal(authErrorMessage({ response: { status: 401 } }, true, messages), messages.loginInvalid);
  assert.equal(authErrorMessage({ response: { status: 429 } }, false, messages), messages.tooMany);
  assert.equal(authErrorMessage(new Error('boom'), false, messages), messages.generic);
});

test('criar conta em modo local: sem texto de Google e com checagem de senha', () => {
  const login = readFileSync('src/pages/Login.tsx', 'utf8');
  assert.match(login, /SOCIAL_LOGIN_ENABLED \? t\.loginSignupWithGoogle : t\.signupAlreadyHaveAccount/);
  assert.match(login, /needsLocalSignupPassword\(data\.password, SOCIAL_LOGIN_ENABLED\)/);
  assert.match(login, /authErrorMessage\(err, isLogin/);
});
