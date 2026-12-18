const VALID_OPTIONS = new Set(['A', 'B', 'C', 'D']);

/**
 * Grades a student's quiz submission on a 10-point scale (rounded to 2 decimals).
 * Unanswered (`null`) or invalid options are treated as `null` and counted wrong.
 */
export function gradeQuizSubmission(questions, submittedAnswers = []) {
  const answerMap = new Map();
  if (Array.isArray(submittedAnswers)) {
    for (const item of submittedAnswers) {
      if (!item || item.questionId === undefined || item.questionId === null) continue;
      const qId = Number(item.questionId);
      const rawOpt =
        typeof item.selectedOption === 'string' ? item.selectedOption.trim().toUpperCase() : null;
      const normalized = rawOpt && VALID_OPTIONS.has(rawOpt) ? rawOpt : null;
      answerMap.set(qId, normalized);
    }
  }

  let correctCount = 0;
  const userAnswers = [];
  const review = [];

  for (const q of questions) {
    const selectedOption = answerMap.has(q.id) ? answerMap.get(q.id) : null;
    const isCorrect = selectedOption !== null && selectedOption === q.correct_option;
    if (isCorrect) {
      correctCount += 1;
    }

    userAnswers.push({
      questionId: q.id,
      selectedOption,
      isCorrect,
    });

    review.push({
      question_id: q.id,
      question_text: q.question_text,
      option_a: q.option_a,
      option_b: q.option_b,
      option_c: q.option_c,
      option_d: q.option_d,
      difficulty: q.difficulty,
      selected_option: selectedOption,
      correct_option: q.correct_option,
      is_correct: isCorrect,
      explanation: q.explanation,
    });
  }

  const totalQuestions = questions.length;
  const score =
    totalQuestions > 0 ? Number(((correctCount / totalQuestions) * 10).toFixed(2)) : 0;

  return {
    score,
    correctCount,
    totalQuestions,
    userAnswers,
    review,
  };
}

/**
 * Rebuilds the full per-question review list from stored `quiz_results.user_answers` JSON.
 */
export function buildQuizReview(questions, storedUserAnswers = []) {
  const map = new Map();
  if (Array.isArray(storedUserAnswers)) {
    for (const entry of storedUserAnswers) {
      if (entry && entry.questionId !== undefined) {
        map.set(Number(entry.questionId), entry);
      }
    }
  }

  return questions.map((q) => {
    const saved = map.get(q.id);
    const selected = saved ? saved.selectedOption : null;
    const isCorrect = saved ? Boolean(saved.isCorrect) : selected === q.correct_option;
    return {
      question_id: q.id,
      question_text: q.question_text,
      option_a: q.option_a,
      option_b: q.option_b,
      option_c: q.option_c,
      option_d: q.option_d,
      difficulty: q.difficulty,
      selected_option: selected,
      correct_option: q.correct_option,
      is_correct: isCorrect,
      explanation: q.explanation,
    };
  });
}
