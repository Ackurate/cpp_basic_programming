const QUESTION_HEADER_RE = /^#{2,4}\s+(?:\d+\.\s*)?Câu hỏi\b/i;
const BOLD_QUESTION_HEADER_RE = /^\*\*Câu hỏi (?:kiểm tra|trắc nghiệm)\*\*$/i;
const ANY_HEADING_RE = /^#{1,4}\s+/;
const QUESTION_SPLIT_RE = /(?=^\*\*Câu\s+\d+[:.]\*\*)/m;
const QUESTION_PREFIX_RE = /^\*\*Câu\s+\d+[:.]\*\*\s*/;
const ANSWER_RE = /\*\*Đáp án(?:\s+đúng)?:\s*(?:([A-D])\.?\*\*|\*\*\s*([A-D])\.?)/i;
const VALID_OPTIONS = new Set(['A', 'B', 'C', 'D']);

/**
 * Splits a lesson Markdown body into clean theory Markdown and extracted
 * end-of-lesson checkpoint questions (only from the final question block).
 */
export function splitLessonContentAndQuestions(rawMarkdown) {
  const source = typeof rawMarkdown === 'string' ? rawMarkdown : '';
  const lines = source.split(/\r?\n/);

  let inCode = false;
  let inQuestionBlock = false;
  let currentBlock = [];
  const questionBlocks = [];
  const theoryLines = [];

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    const trimmed = line.trim();

    if (trimmed.startsWith('```')) {
      inCode = !inCode;
    }

    if (!inCode) {
      const isQuestionStart =
        QUESTION_HEADER_RE.test(trimmed) || BOLD_QUESTION_HEADER_RE.test(trimmed);
      const isNextMajorHeading =
        ANY_HEADING_RE.test(trimmed) && !QUESTION_HEADER_RE.test(trimmed);

      if (isQuestionStart) {
        if (inQuestionBlock && currentBlock.length > 0) {
          questionBlocks.push(currentBlock.join('\n'));
        }
        inQuestionBlock = true;
        currentBlock = [line];
        continue;
      }

      if (inQuestionBlock && isNextMajorHeading) {
        questionBlocks.push(currentBlock.join('\n'));
        currentBlock = [];
        inQuestionBlock = false;
        theoryLines.push(line);
        continue;
      }
    }

    if (inQuestionBlock) {
      currentBlock.push(line);
    } else {
      theoryLines.push(line);
    }
  }

  if (inQuestionBlock && currentBlock.length > 0) {
    questionBlocks.push(currentBlock.join('\n'));
  }

  const theoryMd = theoryLines
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  const checkpointQuestions = [];
  const finalBlock = questionBlocks.length > 0 ? questionBlocks[questionBlocks.length - 1] : '';

  if (finalBlock) {
    const blockBody = finalBlock.replace(/^[^\r\n]+\r?\n?/, '').trim();
    const parts = /^\*\*Câu\s+\d+[:.]\*\*/m.test(blockBody)
      ? blockBody.split(QUESTION_SPLIT_RE).filter((part) => part.trim())
      : [blockBody];

    for (const part of parts) {
      const parsed = parseSingleLessonQuestion(part, checkpointQuestions.length + 1);
      if (parsed) {
        checkpointQuestions.push(parsed);
      }
    }
  }

  return { theoryMd, checkpointQuestions };
}

function parseSingleLessonQuestion(rawPart, orderIndex) {
  const text = rawPart.trim();
  const answerMatch = text.match(ANSWER_RE);
  if (!answerMatch) return null;

  const correctOption = (answerMatch[1] || answerMatch[2] || '').toUpperCase();
  if (!VALID_OPTIONS.has(correctOption)) return null;

  const beforeAnswer = text.slice(0, answerMatch.index).trim();
  const optAMatch = beforeAnswer.match(/^(?:-\s*)?A\.\s+(.+)$/m);
  const optBMatch = beforeAnswer.match(/^(?:-\s*)?B\.\s+(.+)$/m);
  const optCMatch = beforeAnswer.match(/^(?:-\s*)?C\.\s+(.+)$/m);
  const optDMatch = beforeAnswer.match(/^(?:-\s*)?D\.\s+(.+)$/m);

  if (!optAMatch || !optBMatch || !optCMatch || !optDMatch) return null;

  const questionText = beforeAnswer
    .slice(0, optAMatch.index)
    .replace(QUESTION_PREFIX_RE, '')
    .trim();
  if (!questionText) return null;

  const optionA = optAMatch[1].trim();
  const optionB = optBMatch[1].trim();
  const optionC = optCMatch[1].trim();
  const optionD = optDMatch[1].trim();

  const optionMap = { A: optionA, B: optionB, C: optionC, D: optionD };
  const afterAnswer = text.slice(answerMatch.index + answerMatch[0].length).trim();
  const explanation =
    afterAnswer.replace(/^\*\*Giải thích:\*\*\s*/i, '').trim() ||
    `Đáp án đúng là ${correctOption}: ${optionMap[correctOption]}.`;

  return {
    order_index: orderIndex,
    question_text: questionText,
    option_a: optionA,
    option_b: optionB,
    option_c: optionC,
    option_d: optionD,
    correct_option: correctOption,
    explanation,
  };
}

/**
 * Checks whether Markdown still contains embedded question/answer blocks.
 */
export function hasEmbeddedLessonQuestions(markdown) {
  if (typeof markdown !== 'string' || !markdown.trim()) return false;
  const lines = markdown.split(/\r?\n/);
  let inCode = false;
  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.startsWith('```')) {
      inCode = !inCode;
      continue;
    }
    if (inCode) continue;
    if (
      QUESTION_HEADER_RE.test(trimmed) ||
      BOLD_QUESTION_HEADER_RE.test(trimmed) ||
      ANSWER_RE.test(trimmed)
    ) {
      return true;
    }
  }
  return false;
}

/**
 * Grades a student's lesson checkpoint submission server-side.
 *
 * When `passed === false`, `correct_option` and `explanation` are hidden for
 * incorrect/unanswered items so students re-read the theory rather than copying answers.
 * When `passed === true`, full solutions are revealed for every question.
 */
export function gradeLessonCheckpoint(questions, submittedAnswers, passThresholdPercent = 100) {
  const answerMap = new Map();
  if (Array.isArray(submittedAnswers)) {
    for (const item of submittedAnswers) {
      if (!item || item.questionId === undefined || item.questionId === null) continue;
      const qId = Number(item.questionId);
      if (!Number.isInteger(qId) || qId <= 0) continue;
      const normalized =
        typeof item.selectedOption === 'string'
          ? item.selectedOption.trim().toUpperCase()
          : '';
      answerMap.set(qId, VALID_OPTIONS.has(normalized) ? normalized : null);
    }
  }

  const totalQuestions = questions.length;
  let correctCount = 0;

  const evaluated = questions.map((q) => {
    const selectedOption = answerMap.has(q.id) ? answerMap.get(q.id) : null;
    const isCorrect = selectedOption !== null && selectedOption === q.correct_option;
    if (isCorrect) correctCount += 1;
    return { q, selectedOption, isCorrect };
  });

  const score =
    totalQuestions > 0 ? Number(((correctCount / totalQuestions) * 10).toFixed(2)) : 0;
  const passRate =
    totalQuestions > 0 ? Number(((correctCount / totalQuestions) * 100).toFixed(2)) : 0;
  const passed = totalQuestions > 0 && passRate >= passThresholdPercent;

  const review = evaluated.map(({ q, selectedOption, isCorrect }) => ({
    question_id: q.id,
    order_index: q.order_index,
    question_text: q.question_text,
    option_a: q.option_a,
    option_b: q.option_b,
    option_c: q.option_c,
    option_d: q.option_d,
    selected_option: selectedOption,
    is_correct: isCorrect,
    correct_option: passed || isCorrect ? q.correct_option : null,
    explanation: passed || isCorrect ? q.explanation : null,
  }));

  return {
    score,
    correctCount,
    totalQuestions,
    passRate,
    passThreshold: passThresholdPercent,
    passed,
    review,
  };
}
