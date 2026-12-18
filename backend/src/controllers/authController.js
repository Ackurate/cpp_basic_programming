import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { pool } from '../config/db.js';
import { env } from '../config/env.js';
import { AppError } from '../middleware/errorHandler.js';
import { revokeToken } from '../middleware/auth.js';
import { recordAuditLog } from '../services/auditLogService.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SALT_ROUNDS = 10;

function signAuthToken(user) {
  const secret = process.env.JWT_SECRET || env.jwtSecret;
  if (!secret) {
    throw new AppError('JWT_SECRET chưa được cấu hình trên máy chủ.', 500, 'SERVER_CONFIG_ERROR');
  }
  return jwt.sign(
    { id: user.id, full_name: user.full_name, email: user.email, role: user.role },
    secret,
    { expiresIn: env.jwtExpiresIn }
  );
}

/**
 * POST /api/auth/register — Always assigns role = 'student'.
 */
export async function register(req, res, next) {
  try {
    const fullName = typeof req.body.full_name === 'string' ? req.body.full_name.trim() : '';
    const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body.password === 'string' ? req.body.password : '';

    if (!fullName || fullName.length > 100) {
      throw new AppError('Vui lòng nhập họ tên hợp lệ (tối đa 100 ký tự).', 400, 'VALIDATION_ERROR');
    }
    if (!email || !EMAIL_REGEX.test(email) || email.length > 150) {
      throw new AppError('Địa chỉ email không hợp lệ.', 400, 'VALIDATION_ERROR');
    }
    if (password.length < 8) {
      throw new AppError('Mật khẩu phải có ít nhất 8 ký tự.', 400, 'VALIDATION_ERROR');
    }
    if (Buffer.byteLength(password, 'utf8') > 72) {
      throw new AppError('Mật khẩu quá dài (tối đa 72 byte).', 400, 'VALIDATION_ERROR');
    }

    const [existing] = await pool.execute('SELECT id FROM users WHERE email = ?', [email]);
    if (existing.length > 0) {
      throw new AppError('Email này đã được đăng ký tài khoản.', 409, 'EMAIL_EXISTS');
    }

    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
    const assignedRole = 'student';

    const [result] = await pool.execute(
      'INSERT INTO users (full_name, email, password_hash, role) VALUES (?, ?, ?, ?)',
      [fullName, email, passwordHash, assignedRole]
    );

    const user = {
      id: result.insertId,
      full_name: fullName,
      email,
      role: assignedRole,
    };
    const token = signAuthToken(user);

    await recordAuditLog({
      req,
      user,
      action: 'AUTH_REGISTER',
      category: 'auth',
      targetType: 'user',
      targetId: user.id,
      summary: `Đăng ký tài khoản học viên mới: ${user.full_name} (${user.email})`,
      statusCode: 201,
    });

    return res.status(201).json({ token, user });
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/auth/login — Authenticates student or admin.
 */
export async function login(req, res, next) {
  try {
    const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body.password === 'string' ? req.body.password : '';

    if (!email || !password) {
      throw new AppError('Vui lòng nhập đầy đủ email và mật khẩu.', 400, 'VALIDATION_ERROR');
    }

    const [rows] = await pool.execute(
      'SELECT id, full_name, email, password_hash, role FROM users WHERE email = ?',
      [email]
    );

    if (rows.length === 0) {
      await recordAuditLog({
        req,
        user: { email, role: 'guest' },
        action: 'AUTH_LOGIN_FAILED',
        category: 'auth',
        summary: `Đăng nhập thất bại: email không tồn tại (${email})`,
        details: { email, reason: 'USER_NOT_FOUND' },
        statusCode: 401,
      });
      throw new AppError('Email hoặc mật khẩu không chính xác.', 401, 'INVALID_CREDENTIALS');
    }

    const account = rows[0];
    const isMatch = await bcrypt.compare(password, account.password_hash);
    if (!isMatch) {
      await recordAuditLog({
        req,
        user: {
          id: account.id,
          full_name: account.full_name,
          email: account.email,
          role: account.role,
        },
        action: 'AUTH_LOGIN_FAILED',
        category: 'auth',
        targetType: 'user',
        targetId: account.id,
        summary: `Đăng nhập thất bại: sai mật khẩu (${account.email})`,
        details: { email: account.email, reason: 'INVALID_PASSWORD' },
        statusCode: 401,
      });
      throw new AppError('Email hoặc mật khẩu không chính xác.', 401, 'INVALID_CREDENTIALS');
    }

    const user = {
      id: account.id,
      full_name: account.full_name,
      email: account.email,
      role: account.role,
    };
    const token = signAuthToken(user);

    await recordAuditLog({
      req,
      user,
      action: 'AUTH_LOGIN_SUCCESS',
      category: 'auth',
      targetType: 'user',
      targetId: user.id,
      summary: `${user.full_name} đăng nhập thành công (${user.role})`,
      statusCode: 200,
    });

    return res.json({ token, user });
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/auth/me — Returns current authenticated user profile.
 */
export async function me(req, res, next) {
  try {
    const [rows] = await pool.execute(
      'SELECT id, full_name, email, role, created_at FROM users WHERE id = ?',
      [req.user.id]
    );

    if (rows.length === 0) {
      throw new AppError('Không tìm thấy tài khoản.', 401, 'UNAUTHORIZED');
    }

    return res.json({ user: rows[0] });
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/auth/logout — Records logout audit event for the authenticated user.
 */
export async function logout(req, res, next) {
  try {
    if (req.authToken) {
      revokeToken(req.authToken, req.tokenExp);
    }

    await recordAuditLog({
      req,
      action: 'AUTH_LOGOUT',
      category: 'auth',
      targetType: 'user',
      targetId: req.user.id,
      summary: `${req.user.full_name || req.user.email} đăng xuất khỏi hệ thống`,
      statusCode: 200,
    });

    return res.json({ loggedOut: true });
  } catch (err) {
    return next(err);
  }
}
