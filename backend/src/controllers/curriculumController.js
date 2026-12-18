import { parseJsonColumn, pool } from '../config/db.js';
import { AppError } from '../middleware/errorHandler.js';
import { recordAuditLog } from '../services/auditLogService.js';
import {
  gradeLessonCheckpoint,
  hasEmbeddedLessonQuestions,
  splitLessonContentAndQuestions,
} from '../services/lessonContentService.js';
import { ensurePlatformTables } from '../services/platformSchemaService.js';

const CHECKPOINT_PASS_THRESHOLD = 100;

async function getUserProgressSnapshot(userId, chapterId = null) {
  const [[overallRow]] = await pool.execute(
    `SELECT
      (SELECT COUNT(*) FROM lessons) AS totalLessons,
      (SELECT COUNT(*) FROM lesson_progress WHERE user_id = ?) AS completedLessons`,
    [userId]
  );

  const totalLessons = Number(overallRow?.totalLessons || 0);
  const completedLessons = Number(overallRow?.completedLessons || 0);
  const overallProgress = {
    completedLessons,
    totalLessons,
    completionRate:
      totalLessons > 0 ? Number(((completedLessons / totalLessons) * 100).toFixed(2)) : 0,
  };

  let chapterProgress = null;
  if (chapterId) {
    const [[chRow]] = await pool.execute(
      `SELECT
        (SELECT COUNT(*) FROM lessons WHERE chapter_id = ?) AS totalLessons,
        (SELECT COUNT(*)
         FROM lesson_progress lp
         INNER JOIN lessons l ON l.id = lp.lesson_id
         WHERE lp.user_id = ? AND l.chapter_id = ?) AS completedLessons`,
      [chapterId, userId, chapterId]
    );
    const chTotal = Number(chRow?.totalLessons || 0);
    const chCompleted = Number(chRow?.completedLessons || 0);
    chapterProgress = {
      chapterId: Number(chapterId),
      completedLessons: chCompleted,
      totalLessons: chTotal,
      completionRate: chTotal > 0 ? Number(((chCompleted / chTotal) * 100).toFixed(2)) : 0,
    };
  }

  return { overallProgress, chapterProgress };
}

/**
 * GET /api/chapters
 * Lists all chapters sorted by order_index ASC with nested lessons,
 * per-user completion status, checkpoint question count, and quiz count.
 */
export async function getChapters(req, res, next) {
  try {
    await ensurePlatformTables();
    const userId = req.user.id;

    const [chapters] = await pool.execute(
      `SELECT
        c.id,
        c.title,
        c.description,
        c.order_index,
        COUNT(DISTINCT q.id) AS question_count
      FROM chapters c
      LEFT JOIN questions q ON q.chapter_id = c.id
      GROUP BY c.id
      ORDER BY c.order_index ASC, c.id ASC`
    );

    const [lessons] = await pool.execute(
      `SELECT
        l.id,
        l.chapter_id,
        l.title,
        l.order_index,
        l.visualization_type,
        CASE WHEN lp.id IS NOT NULL THEN 1 ELSE 0 END AS is_completed,
        (SELECT COUNT(*) FROM lesson_questions lq WHERE lq.lesson_id = l.id) AS checkpoint_count
      FROM lessons l
      LEFT JOIN lesson_progress lp
        ON lp.lesson_id = l.id AND lp.user_id = ?
      ORDER BY l.order_index ASC, l.id ASC`,
      [userId]
    );

    const lessonsByChapter = new Map();
    for (const lesson of lessons) {
      if (!lessonsByChapter.has(lesson.chapter_id)) {
        lessonsByChapter.set(lesson.chapter_id, []);
      }
      lessonsByChapter.get(lesson.chapter_id).push({
        id: lesson.id,
        chapter_id: lesson.chapter_id,
        title: lesson.title,
        order_index: lesson.order_index,
        visualization_type: lesson.visualization_type,
        checkpoint_count: Number(lesson.checkpoint_count || 0),
        is_completed: Boolean(lesson.is_completed),
      });
    }

    const payload = chapters.map((ch) => ({
      id: ch.id,
      title: ch.title,
      description: ch.description,
      order_index: ch.order_index,
      question_count: Number(ch.question_count || 0),
      lessons: lessonsByChapter.get(ch.id) || [],
    }));

    return res.json({ chapters: payload });
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/lessons/:id
 * Returns pure theory Markdown, checkpoint questions WITHOUT answers/explanations,
 * visualization payload, progress snapshot, and previous/next lesson navigation.
 */
export async function getLessonById(req, res, next) {
  try {
    await ensurePlatformTables();
    const lessonId = Number(req.params.id);
    if (!Number.isInteger(lessonId) || lessonId <= 0) {
      throw new AppError('Mã bài học không hợp lệ.', 400, 'VALIDATION_ERROR');
    }

    const userId = req.user.id;
    const [rows] = await pool.execute(
      `SELECT
        l.id,
        l.chapter_id,
        c.title AS chapter_title,
        l.title,
        l.content_md,
        l.visualization_type,
        l.visualization_data,
        l.order_index,
        l.updated_at,
        CASE WHEN lp.id IS NOT NULL THEN 1 ELSE 0 END AS is_completed,
        lp.completed_at,
        lp.score AS checkpoint_score,
        lp.correct_count,
        lp.total_questions
      FROM lessons l
      INNER JOIN chapters c ON c.id = l.chapter_id
      LEFT JOIN lesson_progress lp
        ON lp.lesson_id = l.id AND lp.user_id = ?
      WHERE l.id = ?`,
      [userId, lessonId]
    );

    if (rows.length === 0) {
      throw new AppError('Không tìm thấy bài học.', 404, 'LESSON_NOT_FOUND');
    }

    const lesson = rows[0];
    const cleanContentMd = hasEmbeddedLessonQuestions(lesson.content_md)
      ? splitLessonContentAndQuestions(lesson.content_md).theoryMd
      : lesson.content_md;

    const [checkpointQuestions] = await pool.execute(
      `SELECT
        id,
        order_index,
        question_text,
        option_a,
        option_b,
        option_c,
        option_d
      FROM lesson_questions
      WHERE lesson_id = ?
      ORDER BY order_index ASC, id ASC`,
      [lessonId]
    );

    const [orderedLessons] = await pool.execute(
      `SELECT l.id
      FROM lessons l
      INNER JOIN chapters c ON c.id = l.chapter_id
      ORDER BY c.order_index ASC, l.order_index ASC, l.id ASC`
    );

    const currentIndex = orderedLessons.findIndex((item) => item.id === lessonId);
    const previousLessonId = currentIndex > 0 ? orderedLessons[currentIndex - 1].id : null;
    const nextLessonId =
      currentIndex >= 0 && currentIndex < orderedLessons.length - 1
        ? orderedLessons[currentIndex + 1].id
        : null;

    const { overallProgress, chapterProgress } = await getUserProgressSnapshot(
      userId,
      lesson.chapter_id
    );

    await recordAuditLog({
      req,
      action: 'LESSON_VIEWED',
      category: 'learning',
      targetType: 'lesson',
      targetId: lessonId,
      summary: `Xem bài học "${lesson.title}"`,
      details: {
        chapter_id: lesson.chapter_id,
        lesson_title: lesson.title,
      },
      statusCode: 200,
      dedupeWindowSec: 30,
    });

    return res.json({
      lesson: {
        id: lesson.id,
        chapter_id: lesson.chapter_id,
        chapter_title: lesson.chapter_title,
        title: lesson.title,
        content_md: cleanContentMd,
        visualization_type: lesson.visualization_type,
        visualization_data: parseJsonColumn(lesson.visualization_data),
        order_index: lesson.order_index,
        is_completed: Boolean(lesson.is_completed),
        completed_at: lesson.completed_at || null,
        checkpoint_score:
          lesson.checkpoint_score !== null && lesson.checkpoint_score !== undefined
            ? Number(lesson.checkpoint_score)
            : null,
        correct_count:
          lesson.correct_count !== null && lesson.correct_count !== undefined
            ? Number(lesson.correct_count)
            : null,
        total_questions:
          lesson.total_questions !== null && lesson.total_questions !== undefined
            ? Number(lesson.total_questions)
            : null,
        has_checkpoint: checkpointQuestions.length > 0,
      },
      checkpointQuestions,
      checkpointPassThreshold: CHECKPOINT_PASS_THRESHOLD,
      chapterProgress,
      overallProgress,
      navigation: {
        previousLessonId,
        nextLessonId,
      },
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/lessons/:id/checkpoint/submit
 * Grades the lesson checkpoint questions server-side. Auto-marks lesson completed
 * ONLY when score meets CHECKPOINT_PASS_THRESHOLD (100%).
 */
export async function submitLessonCheckpoint(req, res, next) {
  try {
    await ensurePlatformTables();
    const lessonId = Number(req.params.id);
    if (!Number.isInteger(lessonId) || lessonId <= 0) {
      throw new AppError('Mã bài học không hợp lệ.', 400, 'VALIDATION_ERROR');
    }

    const [lessonRows] = await pool.execute(
      'SELECT id, chapter_id, title FROM lessons WHERE id = ?',
      [lessonId]
    );
    if (lessonRows.length === 0) {
      throw new AppError('Không tìm thấy bài học.', 404, 'LESSON_NOT_FOUND');
    }
    const lesson = lessonRows[0];

    const [questions] = await pool.execute(
      `SELECT
        id,
        order_index,
        question_text,
        option_a,
        option_b,
        option_c,
        option_d,
        correct_option,
        explanation
      FROM lesson_questions
      WHERE lesson_id = ?
      ORDER BY order_index ASC, id ASC`,
      [lessonId]
    );

    if (questions.length === 0) {
      throw new AppError('Bài học này chưa có câu hỏi kiểm tra.', 400, 'NO_CHECKPOINT_QUESTIONS');
    }

    const userId = req.user.id;
    const [existingProgress] = await pool.execute(
      'SELECT id, completed_at FROM lesson_progress WHERE user_id = ? AND lesson_id = ?',
      [userId, lessonId]
    );
    const alreadyCompleted = existingProgress.length > 0;

    const submittedAnswers = Array.isArray(req.body.answers) ? req.body.answers : [];
    const graded = gradeLessonCheckpoint(questions, submittedAnswers, CHECKPOINT_PASS_THRESHOLD);

    let completedAt = existingProgress[0]?.completed_at || null;
    if (graded.passed) {
      await pool.execute(
        `INSERT INTO lesson_progress (user_id, lesson_id, score, correct_count, total_questions)
         VALUES (?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           score = GREATEST(COALESCE(score, 0), VALUES(score)),
           correct_count = GREATEST(COALESCE(correct_count, 0), VALUES(correct_count)),
           total_questions = VALUES(total_questions)`,
        [userId, lessonId, graded.score, graded.correctCount, graded.totalQuestions]
      );
      const [progressRows] = await pool.execute(
        'SELECT completed_at FROM lesson_progress WHERE user_id = ? AND lesson_id = ?',
        [userId, lessonId]
      );
      completedAt = progressRows[0]?.completed_at || new Date().toISOString();
    }

    await recordAuditLog({
      req,
      action: 'LESSON_CHECKPOINT_SUBMITTED',
      category: 'learning',
      targetType: 'lesson',
      targetId: lessonId,
      summary: `${graded.passed ? 'Đạt' : 'Chưa đạt'} kiểm tra bài "${lesson.title}" (${graded.correctCount}/${graded.totalQuestions})`,
      details: {
        chapter_id: lesson.chapter_id,
        score: graded.score,
        correct_count: graded.correctCount,
        total_questions: graded.totalQuestions,
        pass_rate: graded.passRate,
        passed: graded.passed,
      },
      statusCode: 200,
    });

    if (graded.passed && !alreadyCompleted) {
      await recordAuditLog({
        req,
        action: 'LESSON_COMPLETED',
        category: 'learning',
        targetType: 'lesson',
        targetId: lessonId,
        summary: `Hoàn thành bài học "${lesson.title}" sau khi vượt qua kiểm tra`,
        details: {
          chapter_id: lesson.chapter_id,
          score: graded.score,
          correct_count: graded.correctCount,
          total_questions: graded.totalQuestions,
          method: 'checkpoint',
        },
        statusCode: 200,
      });
    }

    const { overallProgress, chapterProgress } = await getUserProgressSnapshot(
      userId,
      lesson.chapter_id
    );

    return res.json({
      lesson_id: lessonId,
      passed: graded.passed,
      is_completed: graded.passed || alreadyCompleted,
      completed_at: completedAt,
      score: graded.score,
      correct_count: graded.correctCount,
      total_questions: graded.totalQuestions,
      pass_rate: graded.passRate,
      pass_threshold: CHECKPOINT_PASS_THRESHOLD,
      review: graded.review,
      chapterProgress,
      overallProgress,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/lessons/:id/complete
 * Marks a lesson completed directly ONLY if it has no checkpoint questions.
 * Lessons with checkpoint questions require passing POST /api/lessons/:id/checkpoint/submit.
 */
export async function completeLesson(req, res, next) {
  try {
    await ensurePlatformTables();
    const lessonId = Number(req.params.id);
    if (!Number.isInteger(lessonId) || lessonId <= 0) {
      throw new AppError('Mã bài học không hợp lệ.', 400, 'VALIDATION_ERROR');
    }

    const [lessonRows] = await pool.execute(
      'SELECT id, chapter_id, title FROM lessons WHERE id = ?',
      [lessonId]
    );
    if (lessonRows.length === 0) {
      throw new AppError('Không tìm thấy bài học.', 404, 'LESSON_NOT_FOUND');
    }
    const lesson = lessonRows[0];

    const userId = req.user.id;
    const [existingProgress] = await pool.execute(
      'SELECT id, completed_at FROM lesson_progress WHERE user_id = ? AND lesson_id = ?',
      [userId, lessonId]
    );
    const alreadyCompleted = existingProgress.length > 0;

    if (!alreadyCompleted) {
      const [[qCount]] = await pool.execute(
        'SELECT COUNT(*) AS cnt FROM lesson_questions WHERE lesson_id = ?',
        [lessonId]
      );
      if (Number(qCount?.cnt || 0) > 0) {
        throw new AppError(
          'Vui lòng trả lời đúng tất cả câu hỏi kiểm tra cuối bài trước khi đánh dấu hoàn thành.',
          400,
          'CHECKPOINT_REQUIRED'
        );
      }

      await pool.execute(
        'INSERT IGNORE INTO lesson_progress (user_id, lesson_id) VALUES (?, ?)',
        [userId, lessonId]
      );

      await recordAuditLog({
        req,
        action: 'LESSON_COMPLETED',
        category: 'learning',
        targetType: 'lesson',
        targetId: lessonId,
        summary: `Hoàn thành bài học "${lesson.title}" (không có câu hỏi kiểm tra)`,
        details: {
          chapter_id: lesson.chapter_id,
          method: 'direct',
        },
        statusCode: 200,
      });
    }

    const [progressRows] = await pool.execute(
      'SELECT completed_at FROM lesson_progress WHERE user_id = ? AND lesson_id = ?',
      [userId, lessonId]
    );

    const { overallProgress, chapterProgress } = await getUserProgressSnapshot(
      userId,
      lesson.chapter_id
    );

    return res.json({
      lesson_id: lessonId,
      completed: true,
      completed_at: progressRows[0]?.completed_at || new Date().toISOString(),
      chapterProgress,
      overallProgress,
    });
  } catch (err) {
    return next(err);
  }
}
