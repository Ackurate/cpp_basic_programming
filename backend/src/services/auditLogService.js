import { parseJsonColumn, pool } from '../config/db.js';
import { ensurePlatformTables } from './platformSchemaService.js';

const SENSITIVE_KEY_RE = /password|token|authorization|secret|api_?key|cookie/i;
const VALID_CATEGORIES = new Set(['auth', 'learning', 'quiz', 'ai', 'admin', 'system']);
const VALID_ROLES = new Set(['guest', 'student', 'admin', 'system']);
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Recursively strips sensitive credentials and caps string/array lengths before storing JSON details.
 */
export function sanitizeAuditDetails(value, depth = 0) {
  if (value === null || value === undefined) return null;
  if (depth > 4) return '[truncated]';

  if (typeof value === 'string') {
    return value.length > 500 ? `${value.slice(0, 500)}…` : value;
  }
  if (typeof value === 'number' || typeof value === 'boolean') {
    return value;
  }
  if (Array.isArray(value)) {
    return value.slice(0, 20).map((item) => sanitizeAuditDetails(item, depth + 1));
  }
  if (typeof value === 'object') {
    const out = {};
    for (const [key, val] of Object.entries(value)) {
      if (SENSITIVE_KEY_RE.test(key)) {
        out[key] = '[REDACTED]';
      } else {
        out[key] = sanitizeAuditDetails(val, depth + 1);
      }
    }
    return out;
  }
  return String(value);
}

/**
 * Extracts a normalized client IP string from an Express request.
 */
export function extractClientIp(req) {
  if (!req) return null;
  const trustProxyEnabled = Boolean(req.app?.get?.('trust proxy'));
  const forwarded = req.headers?.['x-forwarded-for'];
  let ip = '';
  if (trustProxyEnabled && typeof forwarded === 'string' && forwarded.trim()) {
    ip = forwarded.split(',')[0].trim();
  } else {
    ip = req.ip || req.socket?.remoteAddress || '';
  }
  if (!ip) return null;
  if (ip.startsWith('::ffff:')) {
    ip = ip.slice(7);
  }
  return ip.slice(0, 64);
}

function normalizeRole(role) {
  return VALID_ROLES.has(role) ? role : 'guest';
}

function normalizeCategory(category) {
  return VALID_CATEGORIES.has(category) ? category : 'system';
}

/**
 * Appends an immutable entry to `audit_logs`. Never throws to avoid interrupting primary requests.
 */
export async function recordAuditLog({
  req = null,
  user = null,
  action,
  category,
  targetType = null,
  targetId = null,
  summary,
  details = null,
  statusCode = null,
  dedupeWindowSec = 0,
}) {
  try {
    await ensurePlatformTables();

    const actor = user || req?.user || null;
    let userId = actor?.id ? Number(actor.id) : null;
    if (!Number.isInteger(userId) || userId <= 0) {
      userId = null;
    }

    let actorName = actor?.full_name || actor?.actor_name || null;
    let actorEmail = actor?.email || actor?.actor_email || null;
    let actorRole = normalizeRole(actor?.role || actor?.actor_role || (userId ? 'student' : 'guest'));

    if (userId && (!actorName || !actorEmail)) {
      const [userRows] = await pool.execute(
        'SELECT full_name, email, role FROM users WHERE id = ? LIMIT 1',
        [userId]
      );
      if (userRows.length > 0) {
        actorName = actorName || userRows[0].full_name;
        actorEmail = actorEmail || userRows[0].email;
        actorRole = normalizeRole(userRows[0].role);
      }
    }

    const normalizedAction = String(action || 'UNKNOWN_ACTION').slice(0, 80);
    const normalizedCategory = normalizeCategory(category);
    const normalizedTargetType = targetType ? String(targetType).slice(0, 50) : null;
    const normalizedTargetId =
      targetId !== null && targetId !== undefined ? String(targetId).slice(0, 64) : null;

    if (dedupeWindowSec > 0 && userId) {
      const [recent] = await pool.execute(
        `SELECT id FROM audit_logs
         WHERE user_id = ?
           AND action = ?
           AND (target_id <=> ?)
           AND created_at >= DATE_SUB(NOW(3), INTERVAL ? SECOND)
         LIMIT 1`,
        [userId, normalizedAction, normalizedTargetId, Math.max(1, Number(dedupeWindowSec) || 30)]
      );
      if (recent.length > 0) {
        return;
      }
    }

    const sanitizedDetails = details ? sanitizeAuditDetails(details) : null;
    const httpMethod = req?.method ? String(req.method).slice(0, 10) : null;
    const endpoint = req?.originalUrl ? String(req.originalUrl).split('?')[0].slice(0, 255) : null;
    const ipAddress = extractClientIp(req);
    const userAgent = req?.headers?.['user-agent']
      ? String(req.headers['user-agent']).slice(0, 255)
      : null;

    await pool.execute(
      `INSERT INTO audit_logs (
        user_id, actor_name, actor_email, actor_role,
        action, category, target_type, target_id, summary, details,
        http_method, endpoint, status_code, ip_address, user_agent
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        userId,
        actorName ? String(actorName).slice(0, 100) : null,
        actorEmail ? String(actorEmail).slice(0, 150) : null,
        actorRole,
        normalizedAction,
        normalizedCategory,
        normalizedTargetType,
        normalizedTargetId,
        String(summary || normalizedAction).slice(0, 500),
        sanitizedDetails ? JSON.stringify(sanitizedDetails) : null,
        httpMethod,
        endpoint,
        statusCode !== null && statusCode !== undefined ? Number(statusCode) : null,
        ipAddress,
        userAgent,
      ]
    );
  } catch (err) {
    console.error('[AUDIT_LOG_ERROR]', err.message);
  }
}

/**
 * Queries immutable `audit_logs` with filtering, search, pagination, and 24h KPI summary.
 */
export async function queryAuditLogs({
  page = 1,
  limit = 25,
  search = '',
  category = '',
  action = '',
  actorRole = '',
  dateFrom = '',
  dateTo = '',
} = {}) {
  await ensurePlatformTables();

  const safePage = Math.max(1, Number.parseInt(page, 10) || 1);
  const safeLimit = Math.min(100, Math.max(1, Number.parseInt(limit, 10) || 25));

  const conditions = [];
  const params = [];

  const trimmedSearch = typeof search === 'string' ? search.trim() : '';
  if (trimmedSearch) {
    const like = `%${trimmedSearch}%`;
    conditions.push(
      '(actor_name LIKE ? OR actor_email LIKE ? OR summary LIKE ? OR endpoint LIKE ? OR ip_address LIKE ? OR action LIKE ?)'
    );
    params.push(like, like, like, like, like, like);
  }

  if (category && VALID_CATEGORIES.has(category)) {
    conditions.push('category = ?');
    params.push(category);
  }

  const trimmedAction = typeof action === 'string' ? action.trim() : '';
  if (trimmedAction) {
    conditions.push('action = ?');
    params.push(trimmedAction);
  }

  if (actorRole && VALID_ROLES.has(actorRole)) {
    conditions.push('actor_role = ?');
    params.push(actorRole);
  }

  if (typeof dateFrom === 'string' && DATE_RE.test(dateFrom.trim())) {
    conditions.push('created_at >= ?');
    params.push(`${dateFrom.trim()} 00:00:00.000`);
  }

  if (typeof dateTo === 'string' && DATE_RE.test(dateTo.trim())) {
    conditions.push('created_at <= ?');
    params.push(`${dateTo.trim()} 23:59:59.999`);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const [[countRow]] = await pool.query(
    `SELECT COUNT(*) AS total FROM audit_logs ${whereClause}`,
    params
  );
  const total = Number(countRow?.total || 0);
  const totalPages = Math.max(1, Math.ceil(total / safeLimit));
  const clampedPage = Math.min(safePage, totalPages);
  const offset = (clampedPage - 1) * safeLimit;

  const [rows] = await pool.query(
    `SELECT
      id,
      user_id,
      actor_name,
      actor_email,
      actor_role,
      action,
      category,
      target_type,
      target_id,
      summary,
      details,
      http_method,
      endpoint,
      status_code,
      ip_address,
      user_agent,
      created_at
     FROM audit_logs
     ${whereClause}
     ORDER BY created_at DESC, id DESC
     LIMIT ${safeLimit} OFFSET ${offset}`,
    params
  );

  const [[summaryRow]] = await pool.query(
    `SELECT
      COUNT(*) AS totalLogs,
      SUM(CASE WHEN created_at >= DATE_SUB(NOW(3), INTERVAL 24 HOUR) THEN 1 ELSE 0 END) AS last24hCount,
      COUNT(DISTINCT CASE WHEN created_at >= DATE_SUB(NOW(3), INTERVAL 24 HOUR) AND user_id IS NOT NULL THEN user_id ELSE NULL END) AS activeUsers24h,
      SUM(CASE WHEN category = 'admin' THEN 1 ELSE 0 END) AS adminActionsCount,
      SUM(CASE WHEN action = 'AUTH_LOGIN_FAILED' THEN 1 ELSE 0 END) AS failedAuthCount
     FROM audit_logs`
  );

  const [actionRows] = await pool.query(
    'SELECT DISTINCT action FROM audit_logs ORDER BY action ASC'
  );

  return {
    logs: rows.map((row) => ({
      ...row,
      details: parseJsonColumn(row.details),
    })),
    pagination: {
      page: clampedPage,
      limit: safeLimit,
      total,
      totalPages,
    },
    summary: {
      totalLogs: Number(summaryRow?.totalLogs || 0),
      last24hCount: Number(summaryRow?.last24hCount || 0),
      activeUsers24h: Number(summaryRow?.activeUsers24h || 0),
      adminActionsCount: Number(summaryRow?.adminActionsCount || 0),
      failedAuthCount: Number(summaryRow?.failedAuthCount || 0),
    },
    availableActions: actionRows.map((r) => r.action),
  };
}
