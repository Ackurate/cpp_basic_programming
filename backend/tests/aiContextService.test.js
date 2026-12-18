import test from 'node:test';
import assert from 'node:assert/strict';
import { buildLessonScopedMessages } from '../src/services/aiContextService.js';

test('buildLessonScopedMessages injects lesson Markdown into system prompt', () => {
  const messages = buildLessonScopedMessages({
    contextType: 'lesson',
    contextRecord: {
      title: 'Cấu trúc lặp for',
      content_md: '## Vòng lặp for\n```cpp\nfor(int i=0;i<5;i++);\n```',
    },
    userPrompt: 'Điều kiện dừng hoạt động thế nào?',
  });

  assert.equal(messages.length, 2);
  assert.equal(messages[0].role, 'system');
  assert.ok(messages[0].content.includes('Cấu trúc lặp for'));
  assert.ok(messages[0].content.includes('for(int i=0;i<5;i++);'));
  assert.equal(messages[1].role, 'user');
  assert.equal(messages[1].content, 'Điều kiện dừng hoạt động thế nào?');
});

test('buildLessonScopedMessages injects quiz stem, options, answer, explanation, and selectedOption', () => {
  const messages = buildLessonScopedMessages({
    contextType: 'quiz',
    contextRecord: {
      question_text: 'Kết quả `13 % 5` là?',
      option_a: '2',
      option_b: '2.6',
      option_c: '3',
      option_d: '5',
      correct_option: 'C',
      explanation: 'Phép chia lấy dư 13 chia 5 dư 3.',
    },
    userPrompt: 'Vì sao không phải B?',
    selectedOption: 'B',
  });

  assert.equal(messages.length, 2);
  assert.ok(messages[0].content.includes('A. 2'));
  assert.ok(messages[0].content.includes('Đáp án đúng: C'));
  assert.ok(messages[0].content.includes('Phép chia lấy dư 13 chia 5 dư 3.'));
  assert.ok(messages[0].content.includes('Học viên đã chọn đáp án: B'));
});

test('buildLessonScopedMessages throws when lesson content is empty', () => {
  assert.throws(
    () =>
      buildLessonScopedMessages({
        contextType: 'lesson',
        contextRecord: { title: 'Empty', content_md: '   ' },
        userPrompt: 'Giải thích',
      }),
    /trống/
  );
});
