import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildExerciseGenerationMessages,
  buildExerciseReviewMessages,
  buildStudyPlanMessages,
  buildTutorChatMessages,
  extractJsonObject,
  parseExerciseReview,
  parseGeneratedExercise,
  stripThinkingBlocks,
} from '../src/services/aiTutorService.js';

test('buildTutorChatMessages preserves multi-turn history and injects chapter/lesson context', () => {
  const messages = buildTutorChatMessages({
    userPrompt: 'Tại sao đoạn code này bị lỗi truy cập ngoài mảng?',
    historyMessages: [
      { role: 'user', content: 'Mảng 5 phần tử đánh chỉ số từ mấy?' },
      { role: 'assistant', content: 'Từ 0 đến 4.' },
    ],
    chapterContext: {
      title: 'Mảng một chiều và hai chiều',
      description: 'Học cách khai báo và duyệt mảng',
      lessonTitles: ['Định nghĩa mảng', 'Mảng một chiều'],
    },
    lessonContext: {
      title: 'Mảng một chiều',
      content_md: 'Chỉ số mảng bắt đầu từ 0 tới n - 1.',
    },
  });

  assert.equal(messages.length, 4);
  assert.equal(messages[0].role, 'system');
  assert.ok(messages[0].content.includes('Mảng một chiều và hai chiều'));
  assert.ok(messages[0].content.includes('Chỉ số mảng bắt đầu từ 0 tới n - 1.'));
  assert.equal(messages[1].role, 'user');
  assert.equal(messages[2].role, 'assistant');
  assert.equal(messages[3].content, 'Tại sao đoạn code này bị lỗi truy cập ngoài mảng?');
});

test('extractJsonObject and parseGeneratedExercise handle fenced JSON and fallback', () => {
  const fenced = [
    'Đây là bài tập dành cho bạn:',
    '```json',
    JSON.stringify({
      title: 'Tính tổng số chẵn trong mảng',
      prompt_md: 'Viết hàm tính tổng các phần tử chẵn trong mảng `a` kích thước `n`.',
      hints: ['Duyệt mảng bằng vòng lặp for', 'Kiểm tra a[i] % 2 == 0', 'Khởi tạo sum = 0'],
    }),
    '```',
  ].join('\n');

  const parsed = parseGeneratedExercise(fenced);
  assert.equal(parsed.title, 'Tính tổng số chẵn trong mảng');
  assert.equal(parsed.hints.length, 3);

  const fallback = parseGeneratedExercise('## Đề bài\nViết chương trình in ra Hello C++', 'Bài fallback');
  assert.equal(fallback.title, 'Bài fallback');
  assert.ok(fallback.prompt_md.includes('Hello C++'));
  assert.equal(fallback.hints.length, 3);
  assert.equal(extractJsonObject('invalid text'), null);
});

test('parseExerciseReview clamps score and normalizes status', () => {
  const review = parseExerciseReview(
    JSON.stringify({
      status: 'passed',
      score: 12.4,
      feedback_md: 'Code chạy đúng tất cả trường hợp.',
    })
  );

  assert.equal(review.status, 'passed');
  assert.equal(review.score, 10);
  assert.ok(review.feedback_md.includes('Code chạy đúng'));

  const inferred = parseExerciseReview(
    JSON.stringify({
      score: 5.5,
      feedback_md: 'Thiếu kiểm tra n <= 0.',
    })
  );
  assert.equal(inferred.status, 'needs_work');
  assert.equal(inferred.score, 5.5);
});

test('buildStudyPlanMessages includes real progress and chapter scores', () => {
  const messages = buildStudyPlanMessages({
    studentName: 'Minh',
    progressSummary: {
      completedLessons: 12,
      totalLessons: 50,
      completionRate: 24,
      attemptedChapters: 2,
      totalChapters: 7,
      averageBestScore: 6.5,
    },
    chapterBreakdown: [
      { order_index: 1, title: 'Khái niệm cơ bản', completed_lessons: 10, total_lessons: 11, best_quiz_score: 8.5 },
      { order_index: 2, title: 'Cấu trúc điều khiển', completed_lessons: 2, total_lessons: 7, best_quiz_score: 4.5 },
    ],
    quizHistory: [],
  });

  assert.equal(messages.length, 2);
  assert.ok(messages[1].content.includes('Minh'));
  assert.ok(messages[1].content.includes('12/50'));
  assert.ok(messages[1].content.includes('4.5/10'));
});

test('extractJsonObject and parseGeneratedExercise handle nested cpp fences, think blocks, and raw newlines', () => {
  const nestedFence = [
    '<think>Đang suy nghĩ đề bài...</think>',
    '```json',
    JSON.stringify({
      title: 'Máy tính bỏ túi đơn giản',
      prompt_md: 'Hoàn thiện đoạn code sau:\n```cpp\n#include <iostream>\nint main() { return 0; }\n```\nIn kết quả.',
      hints: ['Dùng switch-case', 'Kiểm tra chia cho 0', 'Lặp menu với do-while'],
    }),
    '```',
  ].join('\n');

  const parsed = parseGeneratedExercise(nestedFence);
  assert.equal(parsed.title, 'Máy tính bỏ túi đơn giản');
  assert.ok(parsed.prompt_md.includes('```cpp'));
  assert.deepEqual(parsed.hints, [
    'Dùng switch-case',
    'Kiểm tra chia cho 0',
    'Lặp menu với do-while',
  ]);

  const rawNewlineJson = `{
  "title": "Tổng mảng",
  "prompt_md": "Dòng 1
Dòng 2",
  "hints": ["Gợi ý 1", "Gợi ý 2", "Gợi ý 3"]
}`;
  const parsedNewline = parseGeneratedExercise(rawNewlineJson);
  assert.equal(parsedNewline.title, 'Tổng mảng');
  assert.ok(parsedNewline.prompt_md.includes('Dòng 1\nDòng 2'));
  assert.equal(stripThinkingBlocks('<think>abc</think>Xin chào'), 'Xin chào');
});

test('buildExerciseGenerationMessages & buildExerciseReviewMessages validate inputs', () => {
  const gen = buildExerciseGenerationMessages({ difficulty: 'hard', exerciseType: 'debug' });
  assert.equal(gen.length, 2);
  assert.ok(gen[1].content.includes('Tìm lỗi sai'));

  assert.throws(
    () =>
      buildExerciseReviewMessages({
        exerciseTitle: 'Test',
        promptMd: 'Prompt',
        submissionText: '   ',
      }),
    /nhập code/
  );
});
