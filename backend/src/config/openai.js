import OpenAI from 'openai';
import { env, getActiveAiProvider } from './env.js';
import { stripThinkingBlocks } from '../services/aiTutorService.js';

let cachedClient = null;
let cachedConfigKey = '';
let preferredGeminiEndpointKey = '';
let preferredGeminiEndpointName = '';

/**
 * Lazily returns an OpenAI SDK client pointed at the NVIDIA NIM endpoint.
 * Sets `maxRetries: 0` so upstream timeouts do not silently multiply past client limits.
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
      maxRetries: 0,
    });
    cachedConfigKey = configKey;
  }

  return cachedClient;
}

/**
 * Builds chat completion request parameters, disabling internal thinking mode on
 * Nemotron-3 reasoning models by default for faster, more reliable web responses.
 */
export function buildCompletionParams({
  model = env.nvidiaModel,
  messages,
  temperature = 0.3,
  maxTokens = 2048,
  stream = true,
  enableThinking = env.aiEnableThinking,
}) {
  const params = {
    model,
    messages,
    temperature,
    max_tokens: maxTokens,
    stream,
  };

  if (/nemotron-3/i.test(String(model || '')) && !enableThinking) {
    params.chat_template_kwargs = { enable_thinking: false };
  }

  return params;
}

/**
 * Converts OpenAI-style chat messages to the native Gemini `generateContent` payload.
 * Disables thinking on `gemini-2.5` models by default for fast interactive latency.
 */
export function convertMessagesToGeminiPayload({
  model = env.geminiModel,
  messages,
  temperature = 0.3,
  maxTokens = 2048,
  enableThinking = env.aiEnableThinking,
}) {
  const systemTexts = [];
  const contents = [];

  for (const msg of messages || []) {
    if (!msg || typeof msg.content !== 'string') continue;
    const text = msg.content.trim();
    if (!text) continue;

    if (msg.role === 'system') {
      systemTexts.push(text);
    } else {
      contents.push({
        role: msg.role === 'assistant' ? 'model' : 'user',
        parts: [{ text }],
      });
    }
  }

  const generationConfig = {
    temperature,
    maxOutputTokens: maxTokens,
  };

  if (/gemini-3/i.test(String(model || '')) && !enableThinking) {
    generationConfig.thinkingConfig = { thinkingLevel: 'MINIMAL' };
  } else if (/gemini-2\.5/i.test(String(model || '')) && !enableThinking) {
    generationConfig.thinkingConfig = { thinkingBudget: 0 };
  }

  const payload = {
    contents,
    generationConfig,
  };

  if (systemTexts.length > 0) {
    payload.systemInstruction = {
      parts: [{ text: systemTexts.join('\n\n') }],
    };
  }

  return payload;
}

function buildGeminiEndpoints(apiKey, model) {
  const encodedModel = encodeURIComponent(model);
  if (env.geminiBaseUrl) {
    const base = env.geminiBaseUrl.replace(/\/+$/, '');
    return [
      {
        name: 'custom',
        url: `${base}/models/${encodedModel}:generateContent`,
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
      },
    ];
  }

  const vertexExpress = {
    name: 'vertex-express',
    url: `https://aiplatform.googleapis.com/v1/publishers/google/models/${encodedModel}:generateContent?key=${encodeURIComponent(apiKey)}`,
    headers: {
      'Content-Type': 'application/json',
    },
  };
  const developerApi = {
    name: 'developer-api',
    url: `https://generativelanguage.googleapis.com/v1beta/models/${encodedModel}:generateContent`,
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': apiKey,
    },
  };

  const endpoints = [developerApi, vertexExpress];
  const cacheKey = `${apiKey.slice(0, 8)}|${model}`;
  if (preferredGeminiEndpointKey === cacheKey && preferredGeminiEndpointName) {
    endpoints.sort((a, b) =>
      a.name === preferredGeminiEndpointName ? -1 : b.name === preferredGeminiEndpointName ? 1 : 0
    );
  }
  return endpoints;
}

async function fetchGeminiOnce(endpoint, payload) {
  const res = await fetch(endpoint.url, {
    method: 'POST',
    headers: endpoint.headers,
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(60000),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    let apiMessage = `Gemini API returned HTTP ${res.status}`;
    try {
      const parsed = JSON.parse(errText);
      if (parsed?.error?.message) {
        apiMessage = parsed.error.message;
      }
    } catch {
      // Keep sanitized HTTP status message without exposing query string keys
    }
    const err = new Error(apiMessage);
    err.status = res.status;
    err.endpointName = endpoint.name;
    throw err;
  }

  const data = await res.json();
  const candidate = data?.candidates?.[0];
  const parts = Array.isArray(candidate?.content?.parts) ? candidate.content.parts : [];
  let rawText = '';
  let hasReasoning = false;

  for (const part of parts) {
    if (!part) continue;
    if (part.thought === true) {
      hasReasoning = true;
      continue;
    }
    if (typeof part.text === 'string') {
      rawText += part.text;
    }
  }

  return {
    content: stripThinkingBlocks(rawText),
    finishReason: candidate?.finishReason || null,
    hasReasoning,
  };
}

async function callGeminiNative({
  apiKey = env.geminiApiKey,
  model = env.geminiModel,
  messages,
  temperature = 0.3,
  maxTokens = 2048,
  enableThinking = env.aiEnableThinking,
}) {
  if (!apiKey) {
    const err = new Error('Dịch vụ Trợ lý AI chưa được cấu hình GEMINI_API_KEY trên máy chủ.');
    err.statusCode = 502;
    err.code = 'AI_NOT_CONFIGURED';
    throw err;
  }

  const payload = convertMessagesToGeminiPayload({
    model,
    messages,
    temperature,
    maxTokens,
    enableThinking,
  });

  const endpoints = buildGeminiEndpoints(apiKey, model);
  const cacheKey = `${apiKey.slice(0, 8)}|${model}`;
  let lastError = null;

  for (const endpoint of endpoints) {
    try {
      const result = await fetchGeminiOnce(endpoint, payload);
      preferredGeminiEndpointKey = cacheKey;
      preferredGeminiEndpointName = endpoint.name;
      return result;
    } catch (err) {
      // Retry once without thinkingConfig if the model rejects it
      if (err?.status === 400 && payload.generationConfig?.thinkingConfig) {
        const retryPayload = {
          ...payload,
          generationConfig: { ...payload.generationConfig },
        };
        delete retryPayload.generationConfig.thinkingConfig;
        try {
          const retryResult = await fetchGeminiOnce(endpoint, retryPayload);
          preferredGeminiEndpointKey = cacheKey;
          preferredGeminiEndpointName = endpoint.name;
          return retryResult;
        } catch (retryErr) {
          lastError = retryErr;
        }
      } else {
        lastError = err;
      }

      if (err?.status === 401 || err?.status === 403 || err?.status === 404) {
        continue;
      }
      throw lastError;
    }
  }

  throw lastError;
}

async function consumeStreamingCompletion(client, params) {
  const stream = await client.chat.completions.create(params);
  let rawContent = '';
  let finishReason = null;
  let hasReasoning = false;

  for await (const chunk of stream) {
    const choice = chunk?.choices?.[0];
    if (!choice) continue;
    if (choice.delta?.content) {
      rawContent += choice.delta.content;
    }
    if (choice.delta?.reasoning_content) {
      hasReasoning = true;
    }
    if (choice.finish_reason) {
      finishReason = choice.finish_reason;
    }
  }

  return {
    content: stripThinkingBlocks(rawContent),
    finishReason,
    hasReasoning,
  };
}

/**
 * Generates an AI chat completion using the active provider (`gemini` or `nvidia`).
 * Uses native Gemini REST API (with Vertex AI Express fallback for `AQ.` keys) or
 * streaming NVIDIA NIM completions to avoid upstream idle disconnects.
 */
export async function createChatCompletionText({
  messages,
  temperature = 0.3,
  maxTokens = 2048,
  enableThinking = env.aiEnableThinking,
}) {
  if (getActiveAiProvider() === 'gemini') {
    return callGeminiNative({
      apiKey: env.geminiApiKey,
      model: env.geminiModel,
      messages,
      temperature,
      maxTokens,
      enableThinking,
    });
  }

  const client = getOpenAIClient();
  const params = buildCompletionParams({
    model: env.nvidiaModel,
    messages,
    temperature,
    maxTokens,
    stream: true,
    enableThinking,
  });

  try {
    return await consumeStreamingCompletion(client, params);
  } catch (err) {
    if (params.chat_template_kwargs && (err?.status === 400 || err?.status === 422)) {
      const { chat_template_kwargs: _ignored, ...fallbackParams } = params;
      return await consumeStreamingCompletion(client, fallbackParams);
    }
    throw err;
  }
}
