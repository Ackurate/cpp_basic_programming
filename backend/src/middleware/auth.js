import { createHash } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

const revokedTokenHashes = new Map();

const revokeCleanupTimer = setInterval(() => {
  const now = Date.now();
  for (const [hash, expiresAt] of revokedTokenHashes.entries()) {
    if (now >= expiresAt) {
      revokedTokenHashes.delete(hash);
    }
  }
}, 5 * 60_000);
if (typeof revokeCleanupTimer.unref === 'function') {
  revokeCleanupTimer.unref();
}

function hashToken(token) {
  return createHash('sha256').update(String(token)).digest('hex');
}

/**
 * Revokes a JWT until its expiration timestamp (in-memory denylist).
 */
export function revokeToken(token, expSec = null) {
  if (!token) return;
  const fallbackMs = Date.now() + 7 * 24 * 60 * 60_000;
  const expiresAtMs = Number.isFinite(expSec) && expSec > 0 ? expSec * 1000 : fallbackMs;
  if (expiresAtMs <= Date.now()) return;
  revokedTokenHashes.set(hashToken(token), expiresAtMs);
}

export function isTokenRevoked(token) {
  if (!token) return false;
  const hash = hashToken(token);
  const expiresAtMs = revokedTokenHashes.get(hash);
  if (!expiresAtMs) return false;
  if (Date.now() >= expiresAtMs) {
    revokedTokenHashes.delete(hash);
    return false;
  }
  return true;
}

export function clearRevokedTokens() {
  revokedTokenHashes.clear();
}

/**
 * Verifies the Bearer JWT and attaches `req.user` (`id`, `full_name`, `email`, `role`).
 */
export function authenticateToken(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      message: 'Vui lòng đăng nhập để truy cập tài nguyên này.',
      code: 'UNAUTHORIZED',
    });
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    return res.status(401).json({
      message: 'Token xác thực không hợp lệ.',
      code: 'UNAUTHORIZED',
    });
  }

  if (isTokenRevoked(token)) {
    return res.status(401).json({
      message: 'Phiên đăng nhập đã được đăng xuất. Vui lòng đăng nhập lại.',
      code: 'TOKEN_REVOKED',
    });
  }

  try {
    const secret = process.env.JWT_SECRET || env.jwtSecret;
    const payload = jwt.verify(token, secret);
    req.user = {
      id: payload.id,
      full_name: payload.full_name || null,
      email: payload.email,
      role: payload.role,
    };
    req.authToken = token;
    req.tokenExp = payload.exp || null;
    return next();
  } catch {
    return res.status(401).json({
      message: 'Phiên đăng nhập đã hết hạn hoặc token không hợp lệ.',
      code: 'INVALID_TOKEN',
    });
  }
}

/**
 * Enforces role-based authorization after `authenticateToken`.
 */
export function authorizeRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        message: 'Vui lòng đăng nhập.',
        code: 'UNAUTHORIZED',
      });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        message: 'Bạn không có quyền truy cập chức năng này.',
        code: 'FORBIDDEN',
      });
    }

    return next();
  };
}
