export class AppError extends Error {
  constructor(message, statusCode = 500, code = 'INTERNAL_ERROR') {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
  }
}

/**
 * Centralized Express error middleware returning consistent `{ message, code }` JSON.
 */
export function errorHandler(err, req, res, _next) {
  const statusCode = err.statusCode || 500;
  const code = err.code || (statusCode === 500 ? 'INTERNAL_ERROR' : 'REQUEST_ERROR');

  if (statusCode >= 500) {
    console.error(`[ERROR] ${req.method} ${req.originalUrl}:`, err.message);
  }

  res.status(statusCode).json({
    message:
      statusCode >= 500 && !err.exposePublicMessage && !(err instanceof AppError)
        ? 'Đã xảy ra lỗi hệ thống. Vui lòng thử lại sau.'
        : err.message || 'Đã xảy ra lỗi.',
    code,
  });
}
