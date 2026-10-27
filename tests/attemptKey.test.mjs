import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AttemptKey, newAttemptId } from '../lib/attemptKey.ts';

const counter = () => { let n = 0; return () => `k${++n}`; };

test('same signature reuses key; different signature rotates', () => {
  const a = new AttemptKey(counter());
  assert.equal(a.keyFor('1|10|ZAR'), 'k1');
  assert.equal(a.keyFor('1|10|ZAR'), 'k1');
  assert.equal(a.keyFor('1|11|ZAR'), 'k2');
});

test('settle rotates', () => {
  const a = new AttemptKey(counter());
  a.keyFor('s'); a.settle();
  assert.equal(a.keyFor('s'), 'k2');
});

test('NetworkError-like (no status) keeps key; ApiError 4xx rotates; 409 keeps', () => {
  for (const [err, keep] of [
    [new Error('Network request failed'), true],
    [Object.assign(new Error('x'), { status: 500 }), true],
    [Object.assign(new Error('x'), { status: 409 }), true],
    [Object.assign(new Error('x'), { status: 400 }), false],
    [Object.assign(new Error('x'), { status: 404 }), false],
  ]) {
    const a = new AttemptKey(counter());
    const first = a.keyFor('s'); a.onError(err);
    assert.equal(first === a.keyFor('s'), keep);
  }
});

test('newAttemptId returns RFC4122 v4 shaped ids, distinct, even without crypto', () => {
  const saved = Object.getOwnPropertyDescriptor(globalThis, 'crypto');
  Object.defineProperty(globalThis, 'crypto', { value: undefined, configurable: true });
  try {
    const ids = new Set(Array.from({ length: 200 }, newAttemptId));
    assert.equal(ids.size, 200);
    for (const id of ids) assert.match(id, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  } finally {
    if (saved) Object.defineProperty(globalThis, 'crypto', saved);
  }
});
