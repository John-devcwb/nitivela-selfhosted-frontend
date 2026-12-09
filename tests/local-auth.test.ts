import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decodeLocalToken } from '../src/utils/localAuth.js';

function token(payload: object): string {
  const enc = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
  return `${enc({ alg: 'HS256', typ: 'JWT' })}.${enc(payload)}.assinatura-ficticia`;
}

test('REC-023 local auth: decodes uid of a valid local token', () => {
  const exp = Math.floor(Date.now() / 1000) + 3600;
  assert.deepEqual(decodeLocalToken(token({ sub: 'local:teste', exp })), {
    uid: 'local:teste',
    expiresAt: exp * 1000,
  });
});

test('REC-023 local auth: rejects expired or malformed tokens', () => {
  const past = Math.floor(Date.now() / 1000) - 10;
  assert.equal(decodeLocalToken(token({ sub: 'local:teste', exp: past })), null);
  assert.equal(decodeLocalToken('nao-e-jwt'), null);
  assert.equal(decodeLocalToken(token({ exp: past + 7200 })), null);
});
