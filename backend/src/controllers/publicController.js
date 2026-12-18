import { pool } from '../config/db.js';

/**
 * GET /api/public/overview
 * Public curriculum & platform telemetry for the landing page (no auth required).
 */
export async function getPublicOverview(_req, res, next) {
  try {
    const [[stats]] = await pool.execute(
      `SELECT
        (SELECT COUNT(*) FROM chapters) AS chapterCount,
        (SELECT COUNT(*) FROM lessons) AS lessonCount,
        (SELECT COUNT(*) FROM questions) AS questionCount,
        (SELECT COUNT(*) FROM lessons WHERE visualization_type IS NOT NULL AND visualization_type <> '') AS visualizationCount`
    );

    const [chapters] = await pool.execute(
      `SELECT
        c.id,
        c.title,
        c.description,
        c.order_index,
        COUNT(DISTINCT l.id) AS lesson_count,
        COUNT(DISTINCT q.id) AS question_count
      FROM chapters c
      LEFT JOIN lessons l ON l.chapter_id = c.id
      LEFT JOIN questions q ON q.chapter_id = c.id
      GROUP BY c.id
      ORDER BY c.order_index ASC, c.id ASC`
    );

    const [lessons] = await pool.execute(
      `SELECT id, chapter_id, title, order_index, visualization_type
      FROM lessons
      ORDER BY order_index ASC, id ASC`
    );

    const lessonsByChapter = new Map();
    for (const lesson of lessons) {
      if (!lessonsByChapter.has(lesson.chapter_id)) {
        lessonsByChapter.set(lesson.chapter_id, []);
      }
      lessonsByChapter.get(lesson.chapter_id).push({
        id: lesson.id,
        title: lesson.title,
        order_index: lesson.order_index,
        has_visualization: Boolean(lesson.visualization_type),
      });
    }

    return res.json({
      stats: {
        chapterCount: Number(stats.chapterCount || 0),
        lessonCount: Number(stats.lessonCount || 0),
        questionCount: Number(stats.questionCount || 0),
        visualizationCount: Number(stats.visualizationCount || 0),
      },
      chapters: chapters.map((ch) => {
        const chapterLessons = lessonsByChapter.get(ch.id) || [];
        return {
          id: ch.id,
          title: ch.title,
          description: ch.description,
          order_index: ch.order_index,
          lesson_count: Number(ch.lesson_count || 0),
          question_count: Number(ch.question_count || 0),
          sample_lessons: chapterLessons.slice(0, 5),
        };
      }),
    });
  } catch (err) {
    return next(err);
  }
}
