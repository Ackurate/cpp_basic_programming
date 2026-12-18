import test from 'node:test';
import assert from 'node:assert/strict';
import { createRateLimiter } from '../src/middleware/rateLimit.js';

function createMockRes() {
  return {
    statusCode: 200,
    headers: {},
    body: null,
    setHeader(name, value) {
      this.headers[name] = value;
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
}

test('createRateLimiter allows requests up to max and returns 429 afterwards', () => {
  const limiter = createRateLimiter({
    windowMs: 1000,
    max: 2,
    keyGenerator: () => 'client-a',
  });

  for (let i = 0; i < 2; i += 1) {
    const res = createMockRes();
    let called = false;
    limiter({}, res, () => {
      called = true;
    });
    assert.equal(called, true);
    assert.equal(res.statusCode, 200);
  }

  const blockedRes = createMockRes();
  let blockedNext = false;
  limiter({}, blockedRes, () => {
    blockedNext = true;
  });

  assert.equal(blockedNext, false);
  assert.equal(blockedRes.statusCode, 429);
  assert.equal(blockedRes.body.code, 'RATE_LIMITED');
  assert.ok(blockedRes.headers['Retry-After']);
});
