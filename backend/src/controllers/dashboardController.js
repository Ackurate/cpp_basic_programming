import { pool } from '../config/db.js';

/**
 * GET /api/dashboard
 * Returns lesson completion progress, average best quiz score per chapter,
 * and recent quiz history for the authenticated user.
 */
export async function getDashboard(req, res, next) {
  try {
    const userId = req.user.id;

    const [[lessonCounts]] = await pool.execute(
      `SELECT
        (SELECT COUNT(*) FROM lessons) AS totalLessons,
        (SELECT COUNT(*) FROM lesson_progress WHERE user_id = ?) AS completedLessons`,
      [userId]
    );

    const totalLessons = Number(lessonCounts.totalLessons || 0);
    const completedLessons = Number(lessonCounts.completedLessons || 0);
    const completionRate =
      totalLessons > 0 ? Number(((completedLessons / totalLessons) * 100).toFixed(2)) : 0;

    const [[chapterCounts]] = await pool.execute(
      'SELECT COUNT(*) AS totalChapters FROM chapters'
    );

    const [[quizAggregate]] = await pool.execute(
      `SELECT
        COUNT(*) AS attemptedChapters,
        AVG(best_score) AS averageBestScore
      FROM (
        SELECT chapter_id, MAX(score) AS best_score
        FROM quiz_results
        WHERE user_id = ?
        GROUP BY chapter_id
      ) AS per_chapter_best`,
      [userId]
    );

    const [recentRows] = await pool.execute(
      `SELECT
        qr.id,
        qr.chapter_id,
        c.title AS chapter_title,
        qr.score,
        qr.correct_count,
        qr.total_questions,
        qr.submitted_at
      FROM quiz_results qr
      INNER JOIN chapters c ON c.id = qr.chapter_id
      WHERE qr.user_id = ?
      ORDER BY qr.submitted_at DESC, qr.id DESC
      LIMIT 10`,
      [userId]
    );

    const attemptedChapters = Number(quizAggregate.attemptedChapters || 0);
    const averageBestScore =
      attemptedChapters > 0 && quizAggregate.averageBestScore !== null
        ? Number(Number(quizAggregate.averageBestScore).toFixed(2))
        : null;

    return res.json({
      progress: {
        completedLessons,
        totalLessons,
        completionRate,
      },
      quizStats: {
        attemptedChapters,
        totalChapters: Number(chapterCounts.totalChapters || 0),
        averageBestScore,
      },
      recentQuizzes: recentRows.map((row) => ({
        ...row,
        score: Number(row.score),
      })),
    });
  } catch (err) {
    return next(err);
  }
}
