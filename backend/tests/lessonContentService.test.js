import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  gradeLessonCheckpoint,
  hasEmbeddedLessonQuestions,
  splitLessonContentAndQuestions,
} from '../src/services/lessonContentService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATABASE_DIR = path.resolve(__dirname, '../../database');

test('all 52 lesson markdown files yield clean theory and exact 2 checkpoint questions (104 total)', () => {
  const files = fs
    .readdirSync(DATABASE_DIR)
    .filter((f) => f.endsWith('.md') && !f.startsWith('quiz_'))
    .sort();

  assert.equal(files.length, 52);

  let totalQuestions = 0;
  for (const file of files) {
    const raw = fs.readFileSync(path.join(DATABASE_DIR, file), 'utf8');
    const body = raw.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/, '');
    const { theoryMd, checkpointQuestions } = splitLessonContentAndQuestions(body);

    assert.ok(theoryMd.length > 0, `Empty theoryMd in ${file}`);
    assert.equal(
      hasEmbeddedLessonQuestions(theoryMd),
      false,
      `Leftover embedded question/answer found in theoryMd of ${file}`
    );
    assert.equal(
      checkpointQuestions.length,
      2,
      `Expected exact 2 checkpoint questions in ${file}, got ${checkpointQuestions.length}`
    );

    for (const q of checkpointQuestions) {
      assert.ok(q.question_text.length > 0, `Empty question_text in ${file}`);
      assert.ok(q.option_a.length > 0 && q.option_b.length > 0 && q.option_c.length > 0 && q.option_d.length > 0, `Missing options in ${file}`);
      assert.ok(['A', 'B', 'C', 'D'].includes(q.correct_option), `Bad answer in ${file}`);
      assert.ok(q.explanation.length > 0, `Empty explanation in ${file}`);
    }

    totalQuestions += checkpointQuestions.length;
  }

  assert.equal(totalQuestions, 104);
});

test('gradeLessonCheckpoint reveals full solutions only on 100% pass and hides wrong answers on fail', () => {
  const questions = [
    {
      id: 101,
      order_index: 1,
      question_text: 'Q1?',
      option_a: 'A1',
      option_b: 'B1',
      option_c: 'C1',
      option_d: 'D1',
      correct_option: 'B',
      explanation: 'Exp 1',
    },
    {
      id: 102,
      order_index: 2,
      question_text: 'Q2?',
      option_a: 'A2',
      option_b: 'B2',
      option_c: 'C2',
      option_d: 'D2',
      correct_option: 'C',
      explanation: 'Exp 2',
    },
  ];

  // Partial pass (1/2 = 50%) should FAIL and hide answer/explanation for wrong question 102
  const failResult = gradeLessonCheckpoint(
    questions,
    [
      { questionId: 101, selectedOption: 'B' },
      { questionId: 102, selectedOption: 'A' },
    ],
    100
  );
  assert.equal(failResult.passed, false);
  assert.equal(failResult.correctCount, 1);
  assert.equal(failResult.score, 5);
  assert.equal(failResult.review[0].is_correct, true);
  assert.equal(failResult.review[0].correct_option, 'B');
  assert.equal(failResult.review[0].explanation, 'Exp 1');
  assert.equal(failResult.review[1].is_correct, false);
  assert.equal(failResult.review[1].correct_option, null);
  assert.equal(failResult.review[1].explanation, null);

  // Full pass (2/2 = 100%) should PASS and reveal all solutions
  const passResult = gradeLessonCheckpoint(
    questions,
    [
      { questionId: 101, selectedOption: 'B' },
      { questionId: 102, selectedOption: 'C' },
    ],
    100
  );
  assert.equal(passResult.passed, true);
  assert.equal(passResult.correctCount, 2);
  assert.equal(passResult.score, 10);
  assert.equal(passResult.review[0].explanation, 'Exp 1');
  assert.equal(passResult.review[1].correct_option, 'C');
  assert.equal(passResult.review[1].explanation, 'Exp 2');
});
