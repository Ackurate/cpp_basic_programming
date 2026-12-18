import test from 'node:test';
import assert from 'node:assert/strict';
import { buildQuizReview, gradeQuizSubmission } from '../src/services/quizService.js';

function makeQuestions(count) {
  return Array.from({ length: count }, (_, idx) => ({
    id: idx + 1,
    question_text: `Câu hỏi ${idx + 1}`,
    option_a: 'A',
    option_b: 'B',
    option_c: 'C',
    option_d: 'D',
    correct_option: 'A',
    explanation: `Giải thích ${idx + 1}`,
    difficulty: 'easy',
  }));
}

test('gradeQuizSubmission computes 25/30 as 8.33 on 10-point scale', () => {
  const questions = makeQuestions(30);
  const answers = questions.map((q, idx) => ({
    questionId: q.id,
    selectedOption: idx < 25 ? 'A' : idx === 25 ? null : 'B',
  }));

  const graded = gradeQuizSubmission(questions, answers);

  assert.equal(graded.correctCount, 25);
  assert.equal(graded.totalQuestions, 30);
  assert.equal(graded.score, 8.33);
  assert.equal(graded.userAnswers.length, 30);
  assert.equal(graded.userAnswers[25].selectedOption, null);
  assert.equal(graded.userAnswers[25].isCorrect, false);
  assert.equal(graded.review[0].correct_option, 'A');
  assert.equal(graded.review[0].explanation, 'Giải thích 1');
});

test('gradeQuizSubmission treats invalid options and missing answers as null/wrong', () => {
  const questions = makeQuestions(4);
  const graded = gradeQuizSubmission(questions, [
    { questionId: 1, selectedOption: 'a' },
    { questionId: 2, selectedOption: 'Z' },
  ]);

  assert.equal(graded.correctCount, 1);
  assert.equal(graded.score, 2.5);
  assert.equal(graded.userAnswers[1].selectedOption, null);
  assert.equal(graded.userAnswers[2].selectedOption, null);
  assert.equal(graded.userAnswers[3].selectedOption, null);
});

test('buildQuizReview restores saved selections alongside explanations', () => {
  const questions = makeQuestions(2);
  const review = buildQuizReview(questions, [
    { questionId: 1, selectedOption: 'A', isCorrect: true },
    { questionId: 2, selectedOption: 'C', isCorrect: false },
  ]);

  assert.equal(review[0].selected_option, 'A');
  assert.equal(review[0].is_correct, true);
  assert.equal(review[1].selected_option, 'C');
  assert.equal(review[1].is_correct, false);
  assert.equal(review[1].explanation, 'Giải thích 2');
});
