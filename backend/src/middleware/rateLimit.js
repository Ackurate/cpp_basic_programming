/**
 * Lightweight in-memory fixed-window rate limiter middleware (no external deps).
 */
export function createRateLimiter({
  windowMs = 60_000,
  max = 60,
  keyGenerator = (req) => req.ip || req.socket?.remoteAddress || 'unknown',
  message = 'Bạn thao tác quá nhanh. Vui lòng thử lại sau ít phút.',
  code = 'RATE_LIMITED',
} = {}) {
  const buckets = new Map();

  const cleanupTimer = setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of buckets.entries()) {
      if (now >= entry.resetAt) {
        buckets.delete(key);
      }
    }
  }, Math.max(30_000, Math.min(windowMs, 5 * 60_000)));
  if (typeof cleanupTimer.unref === 'function') {
    cleanupTimer.unref();
  }

  return function rateLimitMiddleware(req, res, next) {
    if (process.env.RATE_LIMIT_DISABLED === 'true') {
      return next();
    }

    const now = Date.now();
    const key = String(keyGenerator(req) || 'unknown');
    let entry = buckets.get(key);
    if (!entry || now >= entry.resetAt) {
      entry = { count: 0, resetAt: now + windowMs };
      buckets.set(key, entry);
    }

    entry.count += 1;
    const remaining = Math.max(0, max - entry.count);
    res.setHeader('X-RateLimit-Limit', String(max));
    res.setHeader('X-RateLimit-Remaining', String(remaining));

    if (entry.count > max) {
      const retryAfterSec = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      return res.status(429).json({
        message,
        code,
        retryAfterSeconds: retryAfterSec,
      });
    }

    return next();
  };
}

export const authLoginLimiter = createRateLimiter({
  windowMs: 15 * 60_000,
  max: 20,
  message: 'Quá nhiều lần đăng nhập từ địa chỉ này. Vui lòng thử lại sau ít phút.',
  code: 'AUTH_RATE_LIMITED',
});

export const authRegisterLimiter = createRateLimiter({
  windowMs: 15 * 60_000,
  max: 10,
  message: 'Quá nhiều lượt đăng ký tài khoản từ địa chỉ này. Vui lòng thử lại sau ít phút.',
  code: 'REGISTER_RATE_LIMITED',
});

export const aiRequestLimiter = createRateLimiter({
  windowMs: 10 * 60_000,
  max: 30,
  keyGenerator: (req) =>
    req.user?.id ? `user:${req.user.id}` : req.ip || req.socket?.remoteAddress || 'unknown',
  message: 'Bạn đã gửi quá nhiều yêu cầu tới Trợ lý AI trong thời gian ngắn. Vui lòng chờ một chút.',
  code: 'AI_RATE_LIMITED',
});
