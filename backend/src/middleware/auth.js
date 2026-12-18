import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

/**
 * Verifies the Bearer JWT and attaches `req.user` (`id`, `email`, `role`).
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

  try {
    const secret = process.env.JWT_SECRET || env.jwtSecret;
    const payload = jwt.verify(token, secret);
    req.user = {
      id: payload.id,
      full_name: payload.full_name || null,
      email: payload.email,
      role: payload.role,
    };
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
