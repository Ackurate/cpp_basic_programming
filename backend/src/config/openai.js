import OpenAI from 'openai';
import { env } from './env.js';

let cachedClient = null;
let cachedConfigKey = '';

/**
 * Lazily returns an OpenAI SDK client pointed at the NVIDIA NIM endpoint.
 */
export function getOpenAIClient() {
  if (!env.nvidiaApiKey) {
    const err = new Error('Dịch vụ Trợ lý AI chưa được cấu hình NVIDIA_API_KEY trên máy chủ.');
    err.statusCode = 502;
    err.code = 'AI_NOT_CONFIGURED';
    throw err;
  }

  const configKey = `${env.nvidiaBaseUrl}|${env.nvidiaApiKey}`;
  if (!cachedClient || cachedConfigKey !== configKey) {
    cachedClient = new OpenAI({
      apiKey: env.nvidiaApiKey,
      baseURL: env.nvidiaBaseUrl,
      timeout: 90000,
    });
    cachedConfigKey = configKey;
  }

  return cachedClient;
}
