import OpenAI from 'openai';
import { env } from './env.js';
import { stripThinkingBlocks } from '../services/aiTutorService.js';

let cachedClient = null;
let cachedConfigKey = '';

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
  enableThinking = env.nvidiaEnableThinking,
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
 * Calls the NVIDIA NIM chat completions API using streaming so long generations
 * keep the HTTP connection alive instead of triggering upstream idle disconnects.
 * Falls back once without `chat_template_kwargs` if the selected model rejects it.
 */
export async function createChatCompletionText({
  messages,
  temperature = 0.3,
  maxTokens = 2048,
  enableThinking = env.nvidiaEnableThinking,
}) {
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
