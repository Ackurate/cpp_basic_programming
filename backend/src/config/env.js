import dotenv from 'dotenv';

dotenv.config();

export const env = {
  port: Number(process.env.PORT || 5000),
  dbHost: process.env.DB_HOST || 'localhost',
  dbPort: Number(process.env.DB_PORT || 3306),
  dbUser: process.env.DB_USER || 'root',
  dbPassword: process.env.DB_PASSWORD ?? '',
  dbName: process.env.DB_NAME || 'cpp_basic_programming',
  jwtSecret: process.env.JWT_SECRET || '',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  aiProvider: (process.env.AI_PROVIDER || 'auto').trim().toLowerCase(),
  nvidiaApiKey: process.env.NVIDIA_API_KEY || '',
  nvidiaBaseUrl: process.env.NVIDIA_BASE_URL || 'https://integrate.api.nvidia.com/v1',
  nvidiaModel: process.env.NVIDIA_MODEL || 'meta/llama-3.1-70b-instruct',
  nvidiaEnableThinking: process.env.NVIDIA_ENABLE_THINKING === 'true',
  geminiApiKey: process.env.GEMINI_API_KEY || '',
  geminiModel: process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite',
  geminiBaseUrl: process.env.GEMINI_BASE_URL || '',
  aiEnableThinking:
    process.env.AI_ENABLE_THINKING === 'true' || process.env.NVIDIA_ENABLE_THINKING === 'true',
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  trustProxy: process.env.TRUST_PROXY === 'true',
};

export function getActiveAiProvider() {
  if (env.aiProvider === 'gemini') return 'gemini';
  if (env.aiProvider === 'nvidia') return 'nvidia';
  if (env.geminiApiKey) return 'gemini';
  return 'nvidia';
}

export function getActiveAiModel() {
  return getActiveAiProvider() === 'gemini' ? env.geminiModel : env.nvidiaModel;
}

/**
 * Validates critical runtime environment variables when starting the server.
 */
export function validateEnv() {
  const missing = [];
  if (!env.jwtSecret) {
    missing.push('JWT_SECRET');
  }
  if (!env.dbName) {
    missing.push('DB_NAME');
  }

  if (missing.length > 0) {
    throw new Error(`Thiếu biến môi trường bắt buộc trong .env: ${missing.join(', ')}`);
  }

  if (!env.nvidiaApiKey && !env.geminiApiKey) {
    console.warn(
      '[WARN] Chưa cấu hình GEMINI_API_KEY hoặc NVIDIA_API_KEY — tính năng Trợ lý AI sẽ báo lỗi khi gọi.'
    );
  }
}
