import { test } from 'node:test';
import assert from 'node:assert/strict';
import { encodeQr } from '../lib/qrEncode.ts';

const CODE = 'PULAPAY1.AAAAAAAAAAAAAAAAAAAAAA.BBBBBBBBBBBBBBBB';

function finderOk(m, top, left) {
  for (let r = 0; r < 7; r++) for (let c = 0; c < 7; c++) {
    const expected = r === 0 || r === 6 || c === 0 || c === 6 || (r >= 2 && r <= 4 && c >= 2 && c <= 4);
    if (m[top + r][left + c] !== expected) return false;
  }
  return true;
}

test('a payment code encodes to a 33x33 (version 4) symbol with intact finder and timing patterns', () => {
  const m = encodeQr(CODE);
  assert.equal(m.length, 33);
  assert.ok(m.every((row) => row.length === 33));
  assert.ok(finderOk(m, 0, 0) && finderOk(m, 0, 26) && finderOk(m, 26, 0));
  for (let i = 8; i < 25; i++) { assert.equal(m[6][i], i % 2 === 0); assert.equal(m[i][6], i % 2 === 0); }
  assert.equal(m[25][8], true, 'dark module');
});

test('encoding is deterministic and input-sensitive', () => {
  assert.deepEqual(encodeQr(CODE), encodeQr(CODE));
  assert.notDeepEqual(encodeQr(CODE), encodeQr(CODE.replace('A', 'C')));
});

test('size grows with content and over-long or non-ASCII input is refused', () => {
  assert.equal(encodeQr('1').length, 21);
  assert.equal(encodeQr('a'.repeat(100)).length, 41);
  assert.throws(() => encodeQr('a'.repeat(200)));
  assert.throws(() => encodeQr('é'));
});
