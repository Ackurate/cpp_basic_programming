const VALID_DIFFICULTIES = new Set(['easy', 'medium', 'hard']);
const VALID_EXERCISE_TYPES = new Set(['coding', 'debug', 'trace_output']);

const DIFFICULTY_LABELS = {
  easy: 'Dễ (cơ bản, làm quen cú pháp)',
  medium: 'Trung bình (vận dụng logic, trường hợp biên)',
  hard: 'Khó (tư duy thuật toán căn bản, nhiều điều kiện)',
};

const EXERCISE_TYPE_LABELS = {
  coding: 'Viết chương trình hoặc hàm C++ hoàn chỉnh',
  debug: 'Tìm lỗi sai trong đoạn code C++ cho sẵn và sửa lại cho đúng',
  trace_output: 'Đọc hiểu đoạn code C++ và giải thích/dự đoán kết quả xuất ra màn hình',
};

/**
 * Removes model reasoning blocks (`<think>...</think>`) before parsing or displaying text.
 */
export function stripThinkingBlocks(rawText) {
  if (typeof rawText !== 'string') return '';
  return rawText.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
}

function escapeRawControlCharsInJsonStrings(str) {
  let out = '';
  let inString = false;
  let escaped = false;

  for (let i = 0; i < str.length; i += 1) {
    const ch = str[i];
    if (inString) {
      if (escaped) {
        out += ch;
        escaped = false;
      } else if (ch === '\\') {
        out += ch;
        escaped = true;
      } else if (ch === '"') {
        out += ch;
        inString = false;
      } else if (ch === '\n') {
        out += '\\n';
      } else if (ch === '\r') {
        out += '\\r';
      } else if (ch === '\t') {
        out += '\\t';
      } else {
        out += ch;
      }
    } else {
      if (ch === '"') inString = true;
      out += ch;
    }
  }
  return out;
}

function tryParseJsonObject(candidate) {
  if (typeof candidate !== 'string') return null;
  const trimmed = candidate.trim();
  if (!trimmed) return null;

  const attempts = [trimmed, escapeRawControlCharsInJsonStrings(trimmed)];
  for (const attempt of attempts) {
    try {
      const parsed = JSON.parse(attempt);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed;
      }
    } catch {
      // Continue trying fallback normalization
    }
  }
  return null;
}

function findBalancedJsonObject(text) {
  let searchFrom = 0;
  while (searchFrom < text.length) {
    const start = text.indexOf('{', searchFrom);
    if (start === -1) return null;

    let depth = 0;
    let inString = false;
    let escaped = false;
    let end = -1;

    for (let i = start; i < text.length; i += 1) {
      const ch = text[i];
      if (inString) {
        if (escaped) {
          escaped = false;
        } else if (ch === '\\') {
          escaped = true;
        } else if (ch === '"') {
          inString = false;
        }
        continue;
      }

      if (ch === '"') {
        inString = true;
      } else if (ch === '{') {
        depth += 1;
      } else if (ch === '}') {
        depth -= 1;
        if (depth === 0) {
          end = i;
          break;
        }
      }
    }

    if (end !== -1) {
      const candidate = text.slice(start, end + 1);
      const parsed = tryParseJsonObject(candidate);
      if (parsed) return parsed;
    }

    searchFrom = start + 1;
  }
  return null;
}

/**
 * Safely extracts and parses a JSON object from an LLM response string,
 * handling `<think>` blocks, outer markdown code fences (including nested
 * ```` ```cpp ```` blocks inside JSON strings), raw newlines, and surrounding prose.
 */
export function extractJsonObject(rawText) {
  if (typeof rawText !== 'string') return null;
  let cleaned = stripThinkingBlocks(rawText);
  if (!cleaned) return null;

  // Strip only the OUTER markdown code fence so nested ```cpp fences inside JSON strings survive
  if (/^\s*```(?:json)?\s*\r?\n?/i.test(cleaned) && /\r?\n?\s*```\s*$/.test(cleaned)) {
    cleaned = cleaned
      .replace(/^\s*```(?:json)?\s*\r?\n?/i, '')
      .replace(/\r?\n?\s*```\s*$/, '')
      .trim();
  }

  return tryParseJsonObject(cleaned) || findBalancedJsonObject(cleaned);
}

/**
 * Builds multi-turn OpenAI chat messages for the dedicated AI Tutor Q&A / Debug mode.
 */
export function buildTutorChatMessages({
  userPrompt,
  historyMessages = [],
  chapterContext = null,
  lessonContext = null,
}) {
  const prompt = typeof userPrompt === 'string' ? userPrompt.trim() : '';
  if (!prompt) {
    throw new Error('Nội dung câu hỏi gửi cho Gia sư AI không được để trống.');
  }

  const systemParts = [
    'Bạn là Gia sư AI chuyên dạy lập trình C++17 căn bản bằng tiếng Việt trên nền tảng C++ SILICON LAB.',
    'VAI TRÒ & PHONG CÁCH GIẢNG DẠY:',
    '1. Giải thích rõ ràng, mạch lạc theo từng bước, phù hợp với sinh viên mới học C++.',
    '2. Khi học viên dán code C++ hoặc hỏi về lỗi, hãy đọc kỹ từng dòng, chỉ rõ nguyên nhân lỗi (cú pháp, kiểu dữ liệu, tràn mảng, con trỏ, điều kiện dừng vòng lặp...), trace giá trị biến minh họa và đưa ra cách sửa chuẩn C++17.',
    '3. Sử dụng Markdown gọn gàng với block code ```cpp ... ``` khi cần minh họa. Ưu tiên dùng code inline (`a[i]`, `5 * 2 = 10`) thay vì ký hiệu toán `$...$` nếu không thật sự cần thiết.',
    '4. Khuyến khích học viên tự tư duy; nếu câu hỏi quá rộng, giải thích cốt lõi trước rồi gợi ý hướng thực hành tiếp theo.',
  ];

  if (chapterContext?.title) {
    systemParts.push('');
    systemParts.push(`=== NGỮ CẢNH CHƯƠNG ĐANG CHỌN: ${chapterContext.title} ===`);
    if (chapterContext.description) {
      systemParts.push(chapterContext.description);
    }
    if (Array.isArray(chapterContext.lessonTitles) && chapterContext.lessonTitles.length > 0) {
      systemParts.push(`Các bài trong chương: ${chapterContext.lessonTitles.join(' | ')}`);
    }
  }

  if (lessonContext?.title && lessonContext?.content_md) {
    const contentSnippet = lessonContext.content_md.trim().slice(0, 6000);
    systemParts.push('');
    systemParts.push(`=== NGỮ CẢNH BÀI HỌC CỤ THỂ: ${lessonContext.title} ===`);
    systemParts.push(contentSnippet);
  }

  const normalizedHistory = Array.isArray(historyMessages)
    ? historyMessages
        .filter(
          (m) =>
            m &&
            (m.role === 'user' || m.role === 'assistant') &&
            typeof m.content === 'string' &&
            m.content.trim().length > 0
        )
        .slice(-10)
        .map((m) => ({ role: m.role, content: m.content.trim() }))
    : [];

  return [
    { role: 'system', content: systemParts.join('\n') },
    ...normalizedHistory,
    { role: 'user', content: prompt },
  ];
}

/**
 * Builds messages asking the LLM to generate a structured C++ exercise + 3 progressive hints.
 */
export function buildExerciseGenerationMessages({
  chapterTitle = '',
  chapterDescription = '',
  lessonTitles = [],
  difficulty = 'medium',
  exerciseType = 'coding',
  focusTopic = '',
}) {
  const safeDifficulty = VALID_DIFFICULTIES.has(difficulty) ? difficulty : 'medium';
  const safeType = VALID_EXERCISE_TYPES.has(exerciseType) ? exerciseType : 'coding';

  const systemContent = [
    'Bạn là Gia sư AI chuyên ra bài tập thực hành C++17 căn bản bằng tiếng Việt.',
    'YÊU CẦU ĐẦU RA BẮT BUỘC:',
    'Trả về DUY NHẤT một JSON object hợp lệ (không kèm giải thích bên ngoài JSON) có cấu trúc sau:',
    '{',
    '  "title": "Tên bài tập ngắn gọn, rõ ràng",',
    '  "prompt_md": "Nội dung đề bài chi tiết định dạng Markdown tiếng Việt (gồm: Mô tả bài toán, Yêu cầu cụ thể, Ví dụ Input/Output hoặc đoạn code mẫu trong block ```cpp)",',
    '  "hints": [',
    '    "Gợi ý 1: định hướng tư duy / công thức / cấu trúc cần dùng",',
    '    "Gợi ý 2: chi tiết các bước xử lý và lưu ý trường hợp biên",',
    '    "Gợi ý 3: khung ý tưởng thuật toán gần sát lời giải (không chép nguyên lời giải hoàn chỉnh)"',
    '  ]',
    '}',
    'Quy tắc sư phạm: Không dùng thư viện ngoài chuẩn C++17; đề bài vừa sức trong phạm vi C++ căn bản. Ưu tiên dùng code inline thay vì ký hiệu toán `$...$` nếu không cần thiết.',
  ].join('\n');

  const userLines = [
    `Hãy tạo 1 bài tập C++ mới với thông số sau:`,
    `- Dạng bài: ${EXERCISE_TYPE_LABELS[safeType]}`,
    `- Độ khó: ${DIFFICULTY_LABELS[safeDifficulty]}`,
    chapterTitle
      ? `- Thuộc chương: ${chapterTitle}${chapterDescription ? ` (${chapterDescription})` : ''}`
      : '- Phạm vi: Kiến thức C++ căn bản tổng hợp (biến, rẽ nhánh, vòng lặp, mảng, chuỗi, hàm, con trỏ hoặc struct)',
  ];

  if (Array.isArray(lessonTitles) && lessonTitles.length > 0) {
    userLines.push(`- Các bài học liên quan: ${lessonTitles.slice(0, 8).join(', ')}`);
  }

  if (typeof focusTopic === 'string' && focusTopic.trim()) {
    userLines.push(`- Yêu cầu trọng tâm từ học viên: ${focusTopic.trim()}`);
  }

  return [
    { role: 'system', content: systemContent },
    { role: 'user', content: userLines.join('\n') },
  ];
}

/**
 * Parses LLM output for a generated exercise with safe fallback if JSON is malformed.
 */
export function parseGeneratedExercise(rawText, fallbackTitle = 'Bài tập luyện tập C++') {
  const fallbackHints = [
    'Đọc kỹ yêu cầu bài toán, xác định rõ dữ liệu đầu vào (input), đầu ra (output) và kiểu dữ liệu phù hợp.',
    'Thử tự chạy tay với một bộ dữ liệu nhỏ để kiểm tra công thức hoặc điều kiện rẽ nhánh/vòng lặp.',
    'Kiểm tra lại các trường hợp biên (như n = 0, số âm, hoặc chỉ số đầu/cuối của mảng).',
  ];

  const parsed = extractJsonObject(rawText);
  if (parsed && typeof parsed.prompt_md === 'string' && parsed.prompt_md.trim()) {
    const title =
      typeof parsed.title === 'string' && parsed.title.trim()
        ? parsed.title.trim().slice(0, 240)
        : fallbackTitle;
    const rawHints = Array.isArray(parsed.hints)
      ? parsed.hints
          .filter((h) => typeof h === 'string' && h.trim().length > 0)
          .map((h) => h.trim())
          .slice(0, 3)
      : [];

    return {
      title,
      prompt_md: parsed.prompt_md.trim(),
      hints: rawHints.length > 0 ? rawHints : fallbackHints,
    };
  }

  const trimmed = typeof rawText === 'string' ? rawText.trim() : '';
  if (!trimmed) {
    throw new Error('Gia sư AI không trả về nội dung đề bài.');
  }

  return {
    title: fallbackTitle,
    prompt_md: trimmed,
    hints: fallbackHints,
  };
}

/**
 * Builds messages asking the LLM to evaluate and grade a student's C++ submission.
 */
export function buildExerciseReviewMessages({
  exerciseTitle,
  promptMd,
  exerciseType = 'coding',
  difficulty = 'medium',
  submissionText,
}) {
  const submission = typeof submissionText === 'string' ? submissionText.trim() : '';
  if (!submission) {
    throw new Error('Vui lòng nhập code hoặc lời giải trước khi nộp bài.');
  }

  const systemContent = [
    'Bạn là Gia sư AI chuyên chấm bài và nhận xét code C++17 căn bản bằng tiếng Việt.',
    'NHIỆM VỤ:',
    '1. Đọc kỹ đề bài và bài làm của học viên.',
    '2. Tự kiểm tra tính đúng đắn về cú pháp C++17, logic, trace thử các trường hợp thông thường và trường hợp biên.',
    '3. Chấm điểm công tâm trên thang 0 đến 10 (điểm >= 7.0 và giải quyết đúng yêu cầu chính mới tính là "passed", ngược lại là "needs_work"). Ưu tiên dùng code inline thay vì ký hiệu `$...$`.',
    '4. Trả về DUY NHẤT một JSON object hợp lệ (không thêm văn bản ngoài JSON):',
    '{',
    '  "status": "passed" | "needs_work",',
    '  "score": 8.5,',
    '  "feedback_md": "Nhận xét chi tiết định dạng Markdown tiếng Việt: Điểm làm tốt, Lỗi/thiếu sót cụ thể (nếu có), Trace ví dụ minh họa, Gợi ý cải thiện"',
    '}',
  ].join('\n');

  const userContent = [
    `=== ĐỀ BÀI: ${exerciseTitle || 'Bài tập C++'} (${exerciseType}, độ khó ${difficulty}) ===`,
    promptMd || '',
    '',
    '=== BÀI LÀM CỦA HỌC VIÊN ===',
    submission,
  ].join('\n');

  return [
    { role: 'system', content: systemContent },
    { role: 'user', content: userContent },
  ];
}

/**
 * Parses LLM grading output with clamping and safe fallback.
 */
export function parseExerciseReview(rawText) {
  const parsed = extractJsonObject(rawText);
  if (parsed && typeof parsed.feedback_md === 'string' && parsed.feedback_md.trim()) {
    let score = Number(parsed.score);
    if (Number.isFinite(score)) {
      score = Math.round(Math.min(10, Math.max(0, score)) * 10) / 10;
    } else {
      score = parsed.status === 'passed' ? 8 : 5;
    }

    const status =
      parsed.status === 'passed' || parsed.status === 'needs_work'
        ? parsed.status
        : score >= 7
          ? 'passed'
          : 'needs_work';

    return {
      status,
      score,
      feedback_md: parsed.feedback_md.trim(),
    };
  }

  const trimmed = typeof rawText === 'string' ? rawText.trim() : '';
  if (!trimmed) {
    throw new Error('Gia sư AI không trả về kết quả chấm bài.');
  }

  return {
    status: 'needs_work',
    score: null,
    feedback_md: trimmed,
  };
}

/**
 * Builds messages for generating a personalized C++ study & review plan from real progress metrics.
 */
export function buildStudyPlanMessages({
  studentName = 'Học viên',
  progressSummary,
  chapterBreakdown = [],
  quizHistory = [],
}) {
  const systemContent = [
    'Bạn là Gia sư AI lập kế hoạch học tập cá nhân hóa cho môn Lập trình C++ căn bản trên C++ SILICON LAB.',
    'Dựa hoàn toàn vào số liệu tiến độ học bài và điểm trắc nghiệm thực tế của học viên dưới đây để đề xuất:',
    '1. Đánh giá nhanh điểm mạnh & lỗ hổng kiến thức hiện tại.',
    '2. Thứ tự 3 ưu tiên cần học/ôn tập tiếp theo (nêu rõ tên chương và lý do).',
    '3. Đề xuất dạng bài tập luyện tay phù hợp để cải thiện chương yếu nhất hoặc tiếp nối chương đang học.',
    'Trình bày bằng Markdown rõ ràng, ngắn gọn, khích lệ tinh thần học tập. Ưu tiên dùng code inline thay vì ký hiệu `$...$`.',
  ].join('\n');

  const chapterLines = chapterBreakdown.map((ch) => {
    const scoreText =
      ch.best_quiz_score !== null && ch.best_quiz_score !== undefined
        ? `Điểm quiz cao nhất: ${ch.best_quiz_score}/10`
        : 'Chưa làm quiz';
    return `- Chương ${ch.order_index}: ${ch.title} | Bài học: ${ch.completed_lessons}/${ch.total_lessons} | ${scoreText}`;
  });

  const recentQuizLines =
    quizHistory.length > 0
      ? quizHistory
          .slice(0, 5)
          .map((q) => `- ${q.chapter_title}: ${q.score}/10 (${q.correct_count}/${q.total_questions} câu đúng)`)
      : ['- Chưa có lượt làm bài kiểm tra nào.'];

  const userContent = [
    `Học viên: ${studentName}`,
    `Tổng tiến độ lý thuyết: ${progressSummary.completedLessons}/${progressSummary.totalLessons} bài (${progressSummary.completionRate}%)`,
    `Số chương đã làm quiz: ${progressSummary.attemptedChapters}/${progressSummary.totalChapters}`,
    `Điểm quiz trung bình (best per chapter): ${progressSummary.averageBestScore !== null ? `${progressSummary.averageBestScore}/10` : 'Chưa có'}`,
    '',
    '=== CHI TIẾT TỪNG CHƯƠNG ===',
    ...chapterLines,
    '',
    '=== LỊCH SỬ QUIZ GẦN ĐÂY ===',
    ...recentQuizLines,
  ].join('\n');

  return [
    { role: 'system', content: systemContent },
    { role: 'user', content: userContent },
  ];
}
