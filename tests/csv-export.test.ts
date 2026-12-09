import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildCsv, escapeCsvCell } from '../src/utils/csvExport.js';

test('quotes are doubled and delimiters/newlines stay inside the cell', () => {
  assert.equal(escapeCsvCell('Padaria "centro", loja'), '"Padaria ""centro"", loja"');
  assert.equal(escapeCsvCell('linha1\nlinha2'), '"linha1\nlinha2"');
});

test('spreadsheet formula injection is neutralized', () => {
  for (const payload of ['=SUM(A1:A9)', '+2+2', '-2+2', '@SUM(A1)', '\t=cmd', ' =cmd']) {
    assert.ok(escapeCsvCell(payload).startsWith('"\'') || escapeCsvCell(payload).startsWith("'"), payload);
  }
  assert.equal(escapeCsvCell('Mercado'), '"Mercado"');
  assert.equal(escapeCsvCell('-25.90'), '"-25.90"'); // plain negative number stays numeric text
});

test('buildCsv joins header and rows', () => {
  assert.equal(buildCsv(['a', 'b'], [['1', 'x,y']]), '"a","b"\n"1","x,y"');
});
