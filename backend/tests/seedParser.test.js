import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  loadAllSeedData,
  parseLessonMarkdown,
  parseQuizMarkdown,
} from '../src/services/seedParser.js';
import { validateVisualizationPayload } from '../src/services/visualizationValidator.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATABASE_DIR = path.resolve(__dirname, '../../database');

test('parseLessonMarkdown extracts frontmatter, body, and visualization if configured', () => {
  const sample = [
    '---',
    'chapter_id: 2',
    'lesson_code: "2.4"',
    'title: "Cấu trúc lặp for"',
    'order_index: 4',
    '---',
    '',
    '## Nội dung vòng lặp for',
  ].join('\n');

  const parsed = parseLessonMarkdown(sample, '2.4_test.md');
  assert.equal(parsed.chapter_id, 2);
  assert.equal(parsed.order_index, 4);
  assert.equal(parsed.title, 'Cấu trúc lặp for');
  assert.equal(parsed.visualization_type, 'loop');
  assert.ok(parsed.visualization_data);
});

test('parseQuizMarkdown handles bold headers, no-dash options, and generates fallback explanation', () => {
  const sample = [
    '---',
    'chapter_id:7',
    'quiz_title: "Test"',
    '---',
    '',
    '**### 7.q01 | easy | multiple_choice**',
    '',
    '**Câu hỏi:** Thư viện đọc ghi file?',
    '',
    'A. `<cmath>`',
    'B. `<fstream>`',
    'C. `<iostream>`',
    'D. `<string>`',
    '',
    '**Đáp án đúng:** B',
  ].join('\n');

  const questions = parseQuizMarkdown(sample, 'quiz_7.md');
  assert.equal(questions.length, 1);
  assert.equal(questions[0].chapter_id, 7);
  assert.equal(questions[0].correct_option, 'B');
  assert.ok(questions[0].explanation.includes('<fstream>'));
});

test('loadAllSeedData loads exact 7 chapters, 52 lessons (5 visualizations, 104 checkpoint questions), and 210 questions from database/', () => {
  const { chapters, lessons, questions } = loadAllSeedData(DATABASE_DIR);

  assert.equal(chapters.length, 7);
  assert.equal(lessons.length, 52);
  assert.equal(questions.length, 210);

  let checkpointCount = 0;
  for (const l of lessons) {
    assert.equal(
      l.checkpoint_questions.length,
      2,
      `Lesson ${l.lesson_code} should have exact 2 checkpoint questions`
    );
    assert.equal(
      /\*\*Đáp án/i.test(l.content_md),
      false,
      `Lesson ${l.lesson_code} theory content_md must not contain answers`
    );
    checkpointCount += l.checkpoint_questions.length;
  }
  assert.equal(checkpointCount, 104);

  const vizLessons = lessons.filter((l) => l.visualization_type !== null);
  assert.equal(vizLessons.length, 5);
  for (const l of vizLessons) {
    const check = validateVisualizationPayload(l.visualization_type, l.visualization_data);
    assert.equal(check.valid, true, `Lesson ${l.lesson_code} viz invalid: ${check.errors.join('; ')}`);
  }

  const perChapter = new Map();
  for (const q of questions) {
    assert.ok(q.question_text.length > 0, `Empty question_text in ${q.question_code}`);
    assert.ok(q.option_a.length > 0, `Empty option_a in ${q.question_code}`);
    assert.ok(q.option_b.length > 0, `Empty option_b in ${q.question_code}`);
    assert.ok(q.option_c.length > 0, `Empty option_c in ${q.question_code}`);
    assert.ok(q.option_d.length > 0, `Empty option_d in ${q.question_code}`);
    assert.ok(['A', 'B', 'C', 'D'].includes(q.correct_option), `Bad correct_option in ${q.question_code}`);
    assert.ok(q.explanation.length > 0, `Empty explanation in ${q.question_code}`);
    assert.ok(['easy', 'medium', 'hard'].includes(q.difficulty), `Bad difficulty in ${q.question_code}`);
    perChapter.set(q.chapter_id, (perChapter.get(q.chapter_id) || 0) + 1);
  }

  for (let ch = 1; ch <= 7; ch++) {
    assert.equal(perChapter.get(ch), 30, `Chapter ${ch} should have 30 questions`);
  }
});
