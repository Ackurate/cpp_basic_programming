import test from 'node:test';
import assert from 'node:assert/strict';
import { extractClientIp, sanitizeAuditDetails } from '../src/services/auditLogService.js';

test('sanitizeAuditDetails redacts sensitive keys recursively and preserves normal fields', () => {
  const input = {
    email: 'sv@example.com',
    password: 'SecretPassword123!',
    nested: {
      apiKey: 'sk-123456',
      token: 'eyJhbGciOiJIUzI1NiJ9',
      score: 10,
      passed: true,
    },
    longText: 'x'.repeat(600),
  };

  const out = sanitizeAuditDetails(input);
  assert.equal(out.email, 'sv@example.com');
  assert.equal(out.password, '[REDACTED]');
  assert.equal(out.nested.apiKey, '[REDACTED]');
  assert.equal(out.nested.token, '[REDACTED]');
  assert.equal(out.nested.score, 10);
  assert.equal(out.nested.passed, true);
  assert.ok(out.longText.length <= 501);
});

test('extractClientIp ignores x-forwarded-for unless trust proxy is enabled and strips IPv6-mapped prefix', () => {
  assert.equal(
    extractClientIp({
      headers: { 'x-forwarded-for': '203.0.113.5, 10.0.0.1' },
      ip: '198.51.100.10',
    }),
    '198.51.100.10'
  );
  assert.equal(
    extractClientIp({
      app: { get: (key) => key === 'trust proxy' },
      headers: { 'x-forwarded-for': '203.0.113.5, 10.0.0.1' },
      ip: '10.0.0.1',
    }),
    '203.0.113.5'
  );
  assert.equal(extractClientIp({ headers: {}, ip: '::ffff:127.0.0.1' }), '127.0.0.1');
  assert.equal(extractClientIp(null), null);
});
