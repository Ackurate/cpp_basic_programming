import test from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import {
  authenticateToken,
  authorizeRole,
  clearRevokedTokens,
  revokeToken,
} from '../src/middleware/auth.js';

function createMockRes() {
  const res = {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
  return res;
}

test('authenticateToken returns 401 when Authorization header is missing', () => {
  const req = { headers: {} };
  const res = createMockRes();
  let nextCalled = false;

  authenticateToken(req, res, () => {
    nextCalled = true;
  });

  assert.equal(nextCalled, false);
  assert.equal(res.statusCode, 401);
  assert.equal(res.body.code, 'UNAUTHORIZED');
});

test('authenticateToken returns 401 when JWT is invalid', () => {
  process.env.JWT_SECRET = 'test-secret-key';
  const req = { headers: { authorization: 'Bearer invalid.jwt.token' } };
  const res = createMockRes();
  let nextCalled = false;

  authenticateToken(req, res, () => {
    nextCalled = true;
  });

  assert.equal(nextCalled, false);
  assert.equal(res.statusCode, 401);
  assert.equal(res.body.code, 'INVALID_TOKEN');
});

test('authenticateToken attaches req.user and calls next for valid JWT', () => {
  process.env.JWT_SECRET = 'test-secret-key';
  const token = jwt.sign({ id: 7, email: 'sv@example.com', role: 'student' }, 'test-secret-key');
  const req = { headers: { authorization: `Bearer ${token}` } };
  const res = createMockRes();
  let nextCalled = false;

  authenticateToken(req, res, () => {
    nextCalled = true;
  });

  assert.equal(nextCalled, true);
  assert.deepEqual(req.user, {
    id: 7,
    full_name: null,
    email: 'sv@example.com',
    role: 'student',
  });
});

test('authenticateToken rejects revoked JWT with 401 TOKEN_REVOKED', () => {
  process.env.JWT_SECRET = 'test-secret-key';
  clearRevokedTokens();
  const token = jwt.sign(
    { id: 9, email: 'logout@example.com', role: 'student' },
    'test-secret-key',
    { expiresIn: '1h' }
  );
  const decoded = jwt.decode(token);
  revokeToken(token, decoded.exp);

  const req = { headers: { authorization: `Bearer ${token}` } };
  const res = createMockRes();
  let nextCalled = false;

  authenticateToken(req, res, () => {
    nextCalled = true;
  });

  assert.equal(nextCalled, false);
  assert.equal(res.statusCode, 401);
  assert.equal(res.body.code, 'TOKEN_REVOKED');
  clearRevokedTokens();
});

test('authorizeRole("admin") returns 403 for student role', () => {
  const middleware = authorizeRole('admin');
  const req = { user: { id: 7, email: 'sv@example.com', role: 'student' } };
  const res = createMockRes();
  let nextCalled = false;

  middleware(req, res, () => {
    nextCalled = true;
  });

  assert.equal(nextCalled, false);
  assert.equal(res.statusCode, 403);
  assert.equal(res.body.code, 'FORBIDDEN');
});

test('authorizeRole("admin") calls next for admin role', () => {
  const middleware = authorizeRole('admin');
  const req = { user: { id: 1, email: 'admin@example.com', role: 'admin' } };
  const res = createMockRes();
  let nextCalled = false;

  middleware(req, res, () => {
    nextCalled = true;
  });

  assert.equal(nextCalled, true);
  assert.equal(res.statusCode, 200);
});
