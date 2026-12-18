import { parseJsonColumn, pool } from '../config/db.js';
import { AppError } from '../middleware/errorHandler.js';
import { buildQuizReview, gradeQuizSubmission } from '../services/quizService.js';
import { recordAuditLog } from '../services/auditLogService.js';

/**
 * GET /api/quizzes/:chapterId
 * Returns quiz questions WITHOUT `correct_option` or `explanation`.
 */
export async function getChapterQuiz(req, res, next) {
  try {
    const chapterId = Number(req.params.chapterId);
    if (!Number.isInteger(chapterId) || chapterId <= 0) {
      throw new AppError('Mã chương không hợp lệ.', 400, 'VALIDATION_ERROR');
    }

    const [chapterRows] = await pool.execute(
      'SELECT id, title, description, order_index FROM chapters WHERE id = ?',
      [chapterId]
    );
    if (chapterRows.length === 0) {
      throw new AppError('Không tìm thấy chương học.', 404, 'CHAPTER_NOT_FOUND');
    }

    const [questions] = await pool.execute(
      `SELECT
        id,
        question_text,
        option_a,
        option_b,
        option_c,
        option_d,
        difficulty
      FROM questions
      WHERE chapter_id = ?
      ORDER BY id ASC`,
      [chapterId]
    );

    await recordAuditLog({
      req,
      action: 'QUIZ_STARTED',
      category: 'quiz',
      targetType: 'chapter',
      targetId: chapterId,
      summary: `Mở bài kiểm tra "${chapterRows[0].title}" (${questions.length} câu)`,
      details: { chapter_id: chapterId, total_questions: questions.length },
      statusCode: 200,
      dedupeWindowSec: 30,
    });

    return res.json({
      chapter: chapterRows[0],
      questions,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/quizzes/:chapterId/submit
 * Auto-grades quiz answers, persists to `quiz_results`, and returns full review.
 */
export async function submitChapterQuiz(req, res, next) {
  try {
    const chapterId = Number(req.params.chapterId);
    if (!Number.isInteger(chapterId) || chapterId <= 0) {
      throw new AppError('Mã chương không hợp lệ.', 400, 'VALIDATION_ERROR');
    }

    const [chapterRows] = await pool.execute('SELECT id, title FROM chapters WHERE id = ?', [
      chapterId,
    ]);
    if (chapterRows.length === 0) {
      throw new AppError('Không tìm thấy chương học.', 404, 'CHAPTER_NOT_FOUND');
    }

    const [questions] = await pool.execute(
      `SELECT
        id,
        question_text,
        option_a,
        option_b,
        option_c,
        option_d,
        correct_option,
        explanation,
        difficulty
      FROM questions
      WHERE chapter_id = ?
      ORDER BY id ASC`,
      [chapterId]
    );

    if (questions.length === 0) {
      throw new AppError('Chương này chưa có câu hỏi trắc nghiệm.', 404, 'NO_QUESTIONS');
    }

    const submittedAnswers = Array.isArray(req.body.answers) ? req.body.answers : [];
    const graded = gradeQuizSubmission(questions, submittedAnswers);

    const [insertRes] = await pool.execute(
      `INSERT INTO quiz_results
        (user_id, chapter_id, score, correct_count, total_questions, user_answers)
      VALUES (?, ?, ?, ?, ?, ?)`,
      [
        req.user.id,
        chapterId,
        graded.score,
        graded.correctCount,
        graded.totalQuestions,
        JSON.stringify(graded.userAnswers),
      ]
    );

    const [[savedRow]] = await pool.execute(
      'SELECT id, chapter_id, score, correct_count, total_questions, submitted_at FROM quiz_results WHERE id = ?',
      [insertRes.insertId]
    );

    await recordAuditLog({
      req,
      action: 'QUIZ_SUBMITTED',
      category: 'quiz',
      targetType: 'quiz_result',
      targetId: savedRow.id,
      summary: `Nộp bài kiểm tra "${chapterRows[0].title}": ${Number(savedRow.score).toFixed(2)}/10 (${savedRow.correct_count}/${savedRow.total_questions})`,
      details: {
        chapter_id: chapterId,
        result_id: savedRow.id,
        score: Number(savedRow.score),
        correct_count: savedRow.correct_count,
        total_questions: savedRow.total_questions,
      },
      statusCode: 201,
    });

    return res.status(201).json({
      chapter: chapterRows[0],
      result: {
        ...savedRow,
        score: Number(savedRow.score),
      },
      review: graded.review,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/quizzes/results/:resultId
 * Returns a saved quiz result + full review (only accessible by owner or admin).
 */
export async function getQuizResultById(req, res, next) {
  try {
    const resultId = Number(req.params.resultId);
    if (!Number.isInteger(resultId) || resultId <= 0) {
      throw new AppError('Mã kết quả không hợp lệ.', 400, 'VALIDATION_ERROR');
    }

    const [rows] = await pool.execute(
      `SELECT
        qr.id,
        qr.user_id,
        qr.chapter_id,
        c.title AS chapter_title,
        qr.score,
        qr.correct_count,
        qr.total_questions,
        qr.user_answers,
        qr.submitted_at
      FROM quiz_results qr
      INNER JOIN chapters c ON c.id = qr.chapter_id
      WHERE qr.id = ?`,
      [resultId]
    );

    if (rows.length === 0) {
      throw new AppError('Không tìm thấy kết quả bài kiểm tra.', 404, 'RESULT_NOT_FOUND');
    }

    const row = rows[0];
    if (row.user_id !== req.user.id && req.user.role !== 'admin') {
      throw new AppError('Bạn không có quyền xem kết quả bài kiểm tra này.', 403, 'FORBIDDEN');
    }

    const [questions] = await pool.execute(
      `SELECT
        id,
        question_text,
        option_a,
        option_b,
        option_c,
        option_d,
        correct_option,
        explanation,
        difficulty
      FROM questions
      WHERE chapter_id = ?
      ORDER BY id ASC`,
      [row.chapter_id]
    );

    const userAnswers = parseJsonColumn(row.user_answers) || [];
    const review = buildQuizReview(questions, userAnswers);

    return res.json({
      chapter: {
        id: row.chapter_id,
        title: row.chapter_title,
      },
      result: {
        id: row.id,
        chapter_id: row.chapter_id,
        score: Number(row.score),
        correct_count: row.correct_count,
        total_questions: row.total_questions,
        submitted_at: row.submitted_at,
      },
      review,
    });
  } catch (err) {
    return next(err);
  }
}
