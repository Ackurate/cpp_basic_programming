import test from 'node:test';
import assert from 'node:assert/strict';
import { buildCompletionParams, convertMessagesToGeminiPayload } from '../src/config/openai.js';

test('buildCompletionParams disables thinking by default for Nemotron-3 models', () => {
  const params = buildCompletionParams({
    model: 'nvidia/nemotron-3-ultra-550b-a55b',
    messages: [{ role: 'user', content: 'Xin chào' }],
    temperature: 0.25,
    maxTokens: 2560,
    enableThinking: false,
  });

  assert.equal(params.stream, true);
  assert.equal(params.max_tokens, 2560);
  assert.deepEqual(params.chat_template_kwargs, { enable_thinking: false });
});

test('buildCompletionParams omits chat_template_kwargs when thinking is enabled or model is non-Nemotron-3', () => {
  const thinkingOn = buildCompletionParams({
    model: 'nvidia/nemotron-3-ultra-550b-a55b',
    messages: [{ role: 'user', content: 'Xin chào' }],
    enableThinking: true,
  });
  assert.equal(thinkingOn.chat_template_kwargs, undefined);

  const llama = buildCompletionParams({
    model: 'meta/llama-3.1-70b-instruct',
    messages: [{ role: 'user', content: 'Xin chào' }],
    enableThinking: false,
  });
  assert.equal(llama.chat_template_kwargs, undefined);
});

test('convertMessagesToGeminiPayload maps systemInstruction, roles, and disables thinking on Gemini 2.5 by default', () => {
  const payload = convertMessagesToGeminiPayload({
    model: 'gemini-2.5-flash',
    messages: [
      { role: 'system', content: 'Bạn là Gia sư C++.' },
      { role: 'user', content: 'Mảng là gì?' },
      { role: 'assistant', content: 'Mảng lưu các phần tử cùng kiểu.' },
      { role: 'user', content: 'Cho ví dụ ngắn.' },
    ],
    temperature: 0.3,
    maxTokens: 2048,
    enableThinking: false,
  });

  assert.deepEqual(payload.systemInstruction, { parts: [{ text: 'Bạn là Gia sư C++.' }] });
  assert.equal(payload.contents.length, 3);
  assert.equal(payload.contents[0].role, 'user');
  assert.equal(payload.contents[1].role, 'model');
  assert.equal(payload.contents[2].role, 'user');
  assert.deepEqual(payload.generationConfig.thinkingConfig, { thinkingBudget: 0 });
  assert.equal(payload.generationConfig.maxOutputTokens, 2048);

  const thinkingOn = convertMessagesToGeminiPayload({
    model: 'gemini-2.5-flash',
    messages: [{ role: 'user', content: 'Hi' }],
    enableThinking: true,
  });
  assert.equal(thinkingOn.generationConfig.thinkingConfig, undefined);

  const gemini3 = convertMessagesToGeminiPayload({
    model: 'gemini-3.5-flash-lite',
    messages: [{ role: 'user', content: 'Xin chào' }],
    enableThinking: false,
  });
  assert.deepEqual(gemini3.generationConfig.thinkingConfig, { thinkingLevel: 'MINIMAL' });
});
