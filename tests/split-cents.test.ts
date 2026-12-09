import { test } from 'node:test';
import assert from 'node:assert/strict';
import { splitCents } from '../src/utils/splitCents';

test('distributes remainder deterministically', () => {
  assert.deepEqual(splitCents(10000, 3), [3334, 3333, 3333]);
  assert.deepEqual(splitCents(2, 4), [1, 1, 0, 0]);
});
test('conserves cents and never creates negative shares', () => {
  for (let total = 0; total <= 1000; total++) {
    for (let count = 1; count <= 20; count++) {
      const shares = splitCents(total, count);
      assert.equal(shares.length, count);
      assert.equal(shares.reduce((sum, value) => sum + value, 0), total);
      assert.ok(shares.every(value => Number.isInteger(value) && value >= 0));
      assert.ok(Math.max(...shares) - Math.min(...shares) <= 1);
    }
  }
});
test('rejects invalid inputs', () => {
  for (const total of [-1, 0.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1]) {
    assert.throws(() => splitCents(total, 2), RangeError);
  }
  for (const count of [0, -1, 1.5, NaN, Infinity]) {
    assert.throws(() => splitCents(100, count), RangeError);
  }
});
