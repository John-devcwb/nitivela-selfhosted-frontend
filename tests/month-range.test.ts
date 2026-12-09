import { test } from 'node:test';
import assert from 'node:assert/strict';
import { monthParam, monthRangeFromParam } from '../src/utils/monthRange.js';

test('REC-016: dashboard month param round-trips to the same month range', () => {
  assert.equal(monthParam(new Date(2026, 11, 15)), '2026-12');
  const range = monthRangeFromParam('2026-12');
  assert.equal(range?.startDate.getFullYear(), 2026);
  assert.equal(range?.startDate.getMonth(), 11);
  assert.equal(range?.startDate.getDate(), 1);
  assert.equal(range?.endDate.getMonth(), 11);
  assert.equal(range?.endDate.getDate(), 31);
});

test('REC-016: invalid month params are ignored, never guessed', () => {
  for (const bad of [null, '', '2026-13', '2026-00', 'dez/2026', '2026-12-01', '0000-01']) {
    assert.equal(monthRangeFromParam(bad), null, String(bad));
  }
  // February leap year end
  assert.equal(monthRangeFromParam('2028-02')?.endDate.getDate(), 29);
});
