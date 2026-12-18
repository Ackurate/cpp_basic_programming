import fs from 'node:fs';
import path from 'node:path';
import { VISUALIZATION_SCENARIOS } from '../data/visualizationScenarios.js';
import { splitLessonContentAndQuestions } from './lessonContentService.js';

export const CHAPTER_METADATA = [
  {
    id: 1,
    order_index: 1,
    title: 'Chương 1: Tổng quan về ngôn ngữ lập trình C++',
    description:
      'Khái niệm lập trình, giải thuật, cấu trúc chương trình C++, nhập xuất cơ bản, kiểu dữ liệu, biến, hằng và biểu thức.',
  },
  {
    id: 2,
    order_index: 2,
    title: 'Chương 2: Các cấu trúc điều khiển',
    description:
      'Cấu trúc rẽ nhánh if/if-else, lựa chọn switch-case, lệnh nhảy goto và các vòng lặp for, while, do-while, break, continue.',
  },
  {
    id: 3,
    order_index: 3,
    title: 'Chương 3: Dữ liệu kiểu mảng',
    description:
      'Định nghĩa mảng, khai báo và thao tác trên mảng một chiều, mảng hai chiều và các bài toán sắp xếp, tìm kiếm cơ bản.',
  },
  {
    id: 4,
    order_index: 4,
    title: 'Chương 4: Dữ liệu kiểu chuỗi',
    description:
      'Khai báo, nhập xuất chuỗi ký tự, các hàm xử lý sao chép, ghép nối, so sánh, biến đổi và đo độ dài chuỗi.',
  },
  {
    id: 5,
    order_index: 5,
    title: 'Chương 5: Con trỏ, hàm và đệ quy',
    description:
      'Tổng quan con trỏ, cấp phát động, khai báo hàm, truyền tham số, nạp chồng hàm, đệ quy và ngăn xếp lời gọi hàm.',
  },
  {
    id: 6,
    order_index: 6,
    title: 'Chương 6: Dữ liệu kiểu cấu trúc (struct)',
    description:
      'Khai báo struct, truy xuất thành phần, mảng cấu trúc và ứng dụng quản lý phân số, sách thư viện, sinh viên.',
  },
  {
    id: 7,
    order_index: 7,
    title: 'Chương 7: Tập tin (File)',
    description:
      'Thao tác mở/đóng tập tin, đọc ghi tập tin văn bản, tập tin nhị phân, sao chép và xử lý dữ liệu lưu trữ trên đĩa.',
  },
];

// Curated A/B/C/D options & explanations for the 12 fill-in-the-blank questions in quiz_1..4.md
const FILL_IN_BLANK_OPTIONS = {
  '1.q16': {
    option_a: '`pow`',
    option_b: '`sqrt`',
    option_c: '`abs`',
    option_d: '`exp`',
    correct_option: 'A',
    explanation: 'Hàm `pow(x, y)` trong thư viện `<cmath>` dùng để tính giá trị lũy thừa x^y.',
  },
  '1.q20': {
    option_a: '`setprecision`',
    option_b: '`setw`',
    option_c: '`setfill`',
    option_d: '`fixed`',
    correct_option: 'B',
    explanation: 'Bộ điều khiển `setw(n)` trong `<iomanip>` quy định độ rộng vùng hiển thị tối thiểu là n ký tự.',
  },
  '1.q24': {
    option_a: '`a + b`',
    option_b: '`b - a`',
    option_c: '`a - b`',
    option_d: '`a * b`',
    correct_option: 'C',
    explanation: 'Sau `a = a + b`, gán `b = a - b` sẽ đưa giá trị cũ của `a` vào `b`, rồi `a = a - b` đưa giá trị cũ của `b` vào `a`.',
  },
  '1.q28': {
    option_a: '`sqrt(x)`',
    option_b: '`int(x)`',
    option_c: '`float(x)`',
    option_d: '`x + 1`',
    correct_option: 'B',
    explanation: 'Nếu phần nguyên `int(x)` bằng chính `x` thì `x` là số nguyên, suy ra `n` là số chính phương.',
  },
  '2.q16': {
    option_a: '`for`',
    option_b: '`if`',
    option_c: '`while`',
    option_d: '`switch`',
    correct_option: 'C',
    explanation: 'Cú pháp vòng lặp kiểm tra điều kiện sau trong C++ là `do { ... } while (dieu_kien);`.',
  },
  '2.q18': {
    option_a: '`1`',
    option_b: '`1.0`',
    option_c: '`0`',
    option_d: '`i`',
    correct_option: 'B',
    explanation: 'Dùng `1.0` (số thực) chia cho `i` để thực hiện phép chia số thực, tránh bị chia nguyên làm mất phần thập phân.',
  },
  '2.q29': {
    option_a: '`return`',
    option_b: '`break`',
    option_c: '`kt`',
    option_d: '`0`',
    correct_option: 'C',
    explanation: 'Câu lệnh `goto kt;` sẽ nhảy thẳng tới nhãn `kt:` được đặt trước lệnh `return 0;`.',
  },
  '3.q15': {
    option_a: '`j - 1`',
    option_b: '`j`',
    option_c: '`j + 1`',
    option_d: '`i + 1`',
    correct_option: 'C',
    explanation: 'Khi xóa phần tử tại vị trí `i`, ta dời từng phần tử phía sau về trước 1 ô bằng phép gán `a[j] = a[j + 1]`.',
  },
  '3.q18': {
    option_a: '`>`',
    option_b: '`<`',
    option_c: '`==`',
    option_d: '`!=`',
    correct_option: 'B',
    explanation: 'Để sắp xếp giảm dần, nếu phần tử đứng trước `a[h][i] < a[h][j]` (nhỏ hơn phần tử sau) thì tiến hành hoán đổi.',
  },
  '3.q29': {
    option_a: '`K + i`',
    option_b: '`K - i`',
    option_c: '`M + i`',
    option_d: '`i`',
    correct_option: 'A',
    explanation: 'Phần tử thứ `i` (với `i` từ `0` đến `M - 1`) tính từ vị trí `K` trong mảng `a` nằm ở chỉ số `K + i`.',
  },
  '4.q16': {
    option_a: '`strcpy`',
    option_b: '`strcat`',
    option_c: '`strlen`',
    option_d: '`strcmp`',
    correct_option: 'D',
    explanation: 'Hàm `strcmp(s1, s2)` so sánh hai chuỗi có phân biệt chữ hoa/thường và trả về `0` khi hai chuỗi giống hệt nhau.',
  },
  '4.q28': {
    option_a: `\`'\\n'\``,
    option_b: `\`'\\t'\``,
    option_c: `\`'\\0'\``,
    option_d: `\`' '\``,
    correct_option: 'C',
    explanation: 'Chuỗi ký tự kiểu C bắt buộc kết thúc bằng ký tự null `\'\\0\'`.',
  },
};

const VALID_DIFFICULTIES = new Set(['easy', 'medium', 'hard']);

function parseFrontmatter(rawContent) {
  const match = rawContent.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!match) {
    throw new Error('Không tìm thấy YAML frontmatter hợp lệ.');
  }

  const meta = {};
  for (const rawLine of match[1].split(/\r?\n/)) {
    const colonIdx = rawLine.indexOf(':');
    if (colonIdx === -1) continue;
    const key = rawLine.slice(0, colonIdx).trim();
    let val = rawLine.slice(colonIdx + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    meta[key] = val;
  }

  return {
    meta,
    body: match[2].trim(),
  };
}

/**
 * Parses one lesson Markdown file from `database/*.md`.
 */
export function parseLessonMarkdown(rawContent, filename = '') {
  const { meta, body } = parseFrontmatter(rawContent);
  const chapterId = Number(meta.chapter_id);
  const orderIndex = Number(meta.order_index);
  const lessonCode = String(meta.lesson_code || '').trim();
  const title = String(meta.title || '').trim();

  if (!Number.isInteger(chapterId) || chapterId < 1 || chapterId > 7) {
    throw new Error(`File bài học ${filename} thiếu hoặc sai chapter_id.`);
  }
  if (!Number.isInteger(orderIndex) || orderIndex < 1) {
    throw new Error(`File bài học ${filename} thiếu hoặc sai order_index.`);
  }
  if (!title) {
    throw new Error(`File bài học ${filename} thiếu title.`);
  }

  const vizScenario = VISUALIZATION_SCENARIOS[lessonCode] || null;
  const { theoryMd, checkpointQuestions } = splitLessonContentAndQuestions(body);

  return {
    chapter_id: chapterId,
    lesson_code: lessonCode,
    title,
    order_index: orderIndex,
    content_md: theoryMd,
    checkpoint_questions: checkpointQuestions,
    visualization_type: vizScenario ? vizScenario.visualization_type : null,
    visualization_data: vizScenario ? vizScenario.visualization_data : null,
  };
}

/**
 * Parses one quiz Markdown file (`database/quiz_1.md` .. `quiz_7.md`).
 */
export function parseQuizMarkdown(rawContent, filename = '') {
  const { meta, body } = parseFrontmatter(rawContent);
  const chapterId = Number(meta.chapter_id);

  if (!Number.isInteger(chapterId) || chapterId < 1 || chapterId > 7) {
    throw new Error(`File quiz ${filename} thiếu hoặc sai chapter_id.`);
  }

  const blocks = body.split(/(?=^(?:\*\*)?###\s+\d+\.q\d+)/m).filter((b) =>
    /^(?:\*\*)?###\s+\d+\.q\d+/.test(b.trim())
  );

  const questions = [];

  for (const rawBlock of blocks) {
    // Strip trailing group headings such as "## Nhóm 3: Khó" or "**## Nhóm 2: Trung bình**"
    const cleanedBlock = rawBlock
      .replace(/^(?:\*\*)?##\s+[^\r\n]*(?:\*\*)?$/gm, '')
      .trim();

    const lines = cleanedBlock.split(/\r?\n/);
    const headerLine = lines[0].replace(/\*\*/g, '').replace(/^###\s*/, '').trim();
    const headerParts = headerLine.split('|').map((s) => s.trim());
    const questionCode = headerParts[0] || '';
    const rawDifficulty = (headerParts[1] || 'medium').toLowerCase();
    const difficulty = VALID_DIFFICULTIES.has(rawDifficulty) ? rawDifficulty : 'medium';

    const bodyText = lines.slice(1).join('\n').trim();

    const answerMatch = bodyText.match(/\*\*Đáp án đúng:\*\*\s*(.+)/);
    if (!answerMatch) {
      throw new Error(`Câu hỏi ${questionCode} trong ${filename} thiếu **Đáp án đúng:**.`);
    }

    const explanationMatch = bodyText.match(/\*\*Giải thích:\*\*\s*([\s\S]+)$/);
    const explicitExplanation = explanationMatch ? explanationMatch[1].trim() : '';

    // Extract section before **Đáp án đúng:**
    const beforeAnswer = bodyText
      .slice(0, answerMatch.index)
      .trim();

    const optAMatch = beforeAnswer.match(/^(?:-\s*)?A\.\s+(.+)$/m);
    const optBMatch = beforeAnswer.match(/^(?:-\s*)?B\.\s+(.+)$/m);
    const optCMatch = beforeAnswer.match(/^(?:-\s*)?C\.\s+(.+)$/m);
    const optDMatch = beforeAnswer.match(/^(?:-\s*)?D\.\s+(.+)$/m);

    let questionText = '';
    let optionA = '';
    let optionB = '';
    let optionC = '';
    let optionD = '';
    let correctOption = '';
    let explanation = explicitExplanation;

    if (optAMatch && optBMatch && optCMatch && optDMatch) {
      questionText = beforeAnswer
        .slice(0, optAMatch.index)
        .replace(/^\*\*Câu hỏi:\*\*\s*/m, '')
        .trim();

      optionA = optAMatch[1].trim();
      optionB = optBMatch[1].trim();
      optionC = optCMatch[1].trim();
      optionD = optDMatch[1].trim();

      const rawAns = answerMatch[1].trim().toUpperCase().replace(/[^A-D]/g, '');
      if (!['A', 'B', 'C', 'D'].includes(rawAns)) {
        throw new Error(`Câu hỏi ${questionCode} có đáp án không hợp lệ: ${answerMatch[1]}`);
      }
      correctOption = rawAns;

      if (!explanation) {
        const optionLookup = { A: optionA, B: optionB, C: optionC, D: optionD };
        explanation = `Đáp án đúng là ${correctOption}: ${optionLookup[correctOption]}.`;
      }
    } else {
      // Fill-in-the-blank question converted cleanly to 4-option multiple choice
      questionText = beforeAnswer.replace(/^\*\*Câu hỏi:\*\*\s*/m, '').trim();
      const mapped = FILL_IN_BLANK_OPTIONS[questionCode];
      if (mapped) {
        optionA = mapped.option_a;
        optionB = mapped.option_b;
        optionC = mapped.option_c;
        optionD = mapped.option_d;
        correctOption = mapped.correct_option;
        explanation = explicitExplanation || mapped.explanation;
      } else {
        const ansText = answerMatch[1].trim();
        optionA = ansText;
        optionB = 'Không có phương án nào đúng';
        optionC = 'Lỗi cú pháp C++';
        optionD = 'Tất cả đều sai';
        correctOption = 'A';
        explanation = explicitExplanation || `Đáp án đúng cần điền là ${ansText}.`;
      }
    }

    questions.push({
      chapter_id: chapterId,
      question_code: questionCode,
      question_text: questionText,
      option_a: optionA,
      option_b: optionB,
      option_c: optionC,
      option_d: optionD,
      correct_option: correctOption,
      explanation,
      difficulty,
    });
  }

  return questions;
}

/**
 * Loads and parses all 7 chapters, 52 lessons, and 210 questions from `database/`.
 */
export function loadAllSeedData(databaseDir) {
  const entries = fs.readdirSync(databaseDir).filter((name) => name.endsWith('.md')).sort();

  const lessonFiles = entries.filter((name) => !name.startsWith('quiz_'));
  const quizFiles = entries.filter((name) => name.startsWith('quiz_'));

  const lessons = lessonFiles.map((file) => {
    const raw = fs.readFileSync(path.join(databaseDir, file), 'utf8');
    return parseLessonMarkdown(raw, file);
  });

  lessons.sort((a, b) => a.chapter_id - b.chapter_id || a.order_index - b.order_index);

  const questions = [];
  for (const file of quizFiles) {
    const raw = fs.readFileSync(path.join(databaseDir, file), 'utf8');
    questions.push(...parseQuizMarkdown(raw, file));
  }

  return {
    chapters: CHAPTER_METADATA,
    lessons,
    questions,
  };
}
