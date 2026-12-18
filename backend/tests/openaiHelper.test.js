import test from 'node:test';
import assert from 'node:assert/strict';
import { buildCompletionParams } from '../src/config/openai.js';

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
