import { parseJsonColumn, pool } from '../config/db.js';
import { AppError } from '../middleware/errorHandler.js';
import { queryAuditLogs, recordAuditLog } from '../services/auditLogService.js';
import {
  hasEmbeddedLessonQuestions,
  splitLessonContentAndQuestions,
} from '../services/lessonContentService.js';
import { ensurePlatformTables } from '../services/platformSchemaService.js';
import { validateVisualizationPayload } from '../services/visualizationValidator.js';

const VALID_OPTIONS = new Set(['A', 'B', 'C', 'D']);
const VALID_DIFFICULTIES = new Set(['easy', 'medium', 'hard']);

function normalizeCheckpointQuestions(rawList) {
  if (!Array.isArray(rawList)) return null;
  const normalized = [];
  for (let i = 0; i < rawList.length; i += 1) {
    const item = rawList[i];
    if (!item || typeof item !== 'object') {
      throw new AppError(`Câu hỏi kiểm tra #${i + 1} không hợp lệ.`, 400, 'VALIDATION_ERROR');
    }
    const questionText = typeof item.question_text === 'string' ? item.question_text.trim() : '';
    const optionA = typeof item.option_a === 'string' ? item.option_a.trim() : '';
    const optionB = typeof item.option_b === 'string' ? item.option_b.trim() : '';
    const optionC = typeof item.option_c === 'string' ? item.option_c.trim() : '';
    const optionD = typeof item.option_d === 'string' ? item.option_d.trim() : '';
    const correctOption =
      typeof item.correct_option === 'string' ? item.correct_option.trim().toUpperCase() : '';
    const explanation = typeof item.explanation === 'string' ? item.explanation.trim() : '';

    if (!questionText || !optionA || !optionB || !optionC || !optionD) {
      throw new AppError(
        `Câu hỏi kiểm tra #${i + 1} phải có đầy đủ đề bài và 4 đáp án A/B/C/D.`,
        400,
        'VALIDATION_ERROR'
      );
    }
    if (!VALID_OPTIONS.has(correctOption)) {
      throw new AppError(
        `Đáp án đúng của câu hỏi kiểm tra #${i + 1} phải là A, B, C hoặc D.`,
        400,
        'VALIDATION_ERROR'
      );
    }

    const optionLookup = { A: optionA, B: optionB, C: optionC, D: optionD };
    normalized.push({
      order_index: i + 1,
      question_text: questionText,
      option_a: optionA,
      option_b: optionB,
      option_c: optionC,
      option_d: optionD,
      correct_option: correctOption,
      explanation: explanation || `Đáp án đúng là ${correctOption}: ${optionLookup[correctOption]}.`,
    });
  }
  return normalized;
}

async function replaceLessonCheckpointQuestions(conn, lessonId, checkpointList) {
  await conn.execute('DELETE FROM lesson_questions WHERE lesson_id = ?', [lessonId]);
  for (const q of checkpointList) {
    await conn.execute(
      `INSERT INTO lesson_questions
        (lesson_id, order_index, question_text, option_a, option_b, option_c, option_d, correct_option, explanation)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        lessonId,
        q.order_index,
        q.question_text,
        q.option_a,
        q.option_b,
        q.option_c,
        q.option_d,
        q.correct_option,
        q.explanation,
      ]
    );
  }
}

// ==================== Chapters CRUD ====================

export async function listChapters(_req, res, next) {
  try {
    const [rows] = await pool.execute(
      `SELECT
        c.id,
        c.title,
        c.description,
        c.order_index,
        c.created_at,
        COUNT(DISTINCT l.id) AS lesson_count,
        COUNT(DISTINCT q.id) AS question_count
      FROM chapters c
      LEFT JOIN lessons l ON l.chapter_id = c.id
      LEFT JOIN questions q ON q.chapter_id = c.id
      GROUP BY c.id
      ORDER BY c.order_index ASC, c.id ASC`
    );

    return res.json({
      chapters: rows.map((r) => ({
        ...r,
        lesson_count: Number(r.lesson_count || 0),
        question_count: Number(r.question_count || 0),
      })),
    });
  } catch (err) {
    return next(err);
  }
}

export async function createChapter(req, res, next) {
  try {
    const title = typeof req.body.title === 'string' ? req.body.title.trim() : '';
    const description =
      typeof req.body.description === 'string' ? req.body.description.trim() : null;
    const orderIndex = Number(req.body.order_index);

    if (!title || title.length > 200) {
      throw new AppError('Tên chương không hợp lệ (tối đa 200 ký tự).', 400, 'VALIDATION_ERROR');
    }
    if (!Number.isInteger(orderIndex) || orderIndex < 1) {
      throw new AppError('order_index phải là số nguyên >= 1.', 400, 'VALIDATION_ERROR');
    }

    const [insertRes] = await pool.execute(
      'INSERT INTO chapters (title, description, order_index) VALUES (?, ?, ?)',
      [title, description, orderIndex]
    );

    const [[chapter]] = await pool.execute('SELECT * FROM chapters WHERE id = ?', [
      insertRes.insertId,
    ]);

    await recordAuditLog({
      req,
      action: 'ADMIN_CHAPTER_CREATED',
      category: 'admin',
      targetType: 'chapter',
      targetId: chapter.id,
      summary: `Admin tạo chương học mới: "${chapter.title}"`,
      details: { order_index: chapter.order_index, title: chapter.title },
      statusCode: 201,
    });

    return res.status(201).json({ chapter });
  } catch (err) {
    return next(err);
  }
}

export async function updateChapter(req, res, next) {
  try {
    const id = Number(req.params.id);
    const title = typeof req.body.title === 'string' ? req.body.title.trim() : '';
    const description =
      typeof req.body.description === 'string' ? req.body.description.trim() : null;
    const orderIndex = Number(req.body.order_index);

    if (!Number.isInteger(id) || id <= 0) {
      throw new AppError('Mã chương không hợp lệ.', 400, 'VALIDATION_ERROR');
    }
    if (!title || title.length > 200) {
      throw new AppError('Tên chương không hợp lệ.', 400, 'VALIDATION_ERROR');
    }
    if (!Number.isInteger(orderIndex) || orderIndex < 1) {
      throw new AppError('order_index phải là số nguyên >= 1.', 400, 'VALIDATION_ERROR');
    }

    const [result] = await pool.execute(
      'UPDATE chapters SET title = ?, description = ?, order_index = ? WHERE id = ?',
      [title, description, orderIndex, id]
    );
    if (result.affectedRows === 0) {
      throw new AppError('Không tìm thấy chương học.', 404, 'CHAPTER_NOT_FOUND');
    }

    const [[chapter]] = await pool.execute('SELECT * FROM chapters WHERE id = ?', [id]);

    await recordAuditLog({
      req,
      action: 'ADMIN_CHAPTER_UPDATED',
      category: 'admin',
      targetType: 'chapter',
      targetId: chapter.id,
      summary: `Admin cập nhật chương học #${chapter.id}: "${chapter.title}"`,
      details: { order_index: chapter.order_index, title: chapter.title },
      statusCode: 200,
    });

    return res.json({ chapter });
  } catch (err) {
    return next(err);
  }
}

export async function deleteChapter(req, res, next) {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      throw new AppError('Mã chương không hợp lệ.', 400, 'VALIDATION_ERROR');
    }

    const [[existing]] = await pool.execute('SELECT id, title FROM chapters WHERE id = ?', [id]);
    const [result] = await pool.execute('DELETE FROM chapters WHERE id = ?', [id]);
    if (result.affectedRows === 0) {
      throw new AppError('Không tìm thấy chương học.', 404, 'CHAPTER_NOT_FOUND');
    }

    await recordAuditLog({
      req,
      action: 'ADMIN_CHAPTER_DELETED',
      category: 'admin',
      targetType: 'chapter',
      targetId: id,
      summary: `Admin xóa chương học #${id}: "${existing?.title || ''}"`,
      statusCode: 200,
    });

    return res.json({ deleted: true, id });
  } catch (err) {
    return next(err);
  }
}

// ==================== Lessons CRUD ====================

export async function listLessons(req, res, next) {
  try {
    await ensurePlatformTables();
    const chapterId = req.query.chapterId ? Number(req.query.chapterId) : null;
    let rows;
    if (chapterId && Number.isInteger(chapterId)) {
      [rows] = await pool.execute(
        `SELECT l.*, c.title AS chapter_title
         FROM lessons l
         INNER JOIN chapters c ON c.id = l.chapter_id
         WHERE l.chapter_id = ?
         ORDER BY l.order_index ASC, l.id ASC`,
        [chapterId]
      );
    } else {
      [rows] = await pool.execute(
        `SELECT l.*, c.title AS chapter_title
         FROM lessons l
         INNER JOIN chapters c ON c.id = l.chapter_id
         ORDER BY c.order_index ASC, l.order_index ASC, l.id ASC`
      );
    }

    const [checkpointRows] = await pool.execute(
      `SELECT id, lesson_id, order_index, question_text, option_a, option_b, option_c, option_d, correct_option, explanation
       FROM lesson_questions
       ORDER BY lesson_id ASC, order_index ASC, id ASC`
    );

    const checkpointsByLesson = new Map();
    for (const q of checkpointRows) {
      if (!checkpointsByLesson.has(q.lesson_id)) {
        checkpointsByLesson.set(q.lesson_id, []);
      }
      checkpointsByLesson.get(q.lesson_id).push(q);
    }

    return res.json({
      lessons: rows.map((row) => {
        const list = checkpointsByLesson.get(row.id) || [];
        return {
          ...row,
          visualization_data: parseJsonColumn(row.visualization_data),
          checkpoint_count: list.length,
          checkpoint_questions: list,
        };
      }),
    });
  } catch (err) {
    return next(err);
  }
}

export async function createLesson(req, res, next) {
  try {
    await ensurePlatformTables();
    const chapterId = Number(req.body.chapter_id);
    const title = typeof req.body.title === 'string' ? req.body.title.trim() : '';
    const rawContentMd = typeof req.body.content_md === 'string' ? req.body.content_md : '';
    const orderIndex = Number(req.body.order_index);

    if (!Number.isInteger(chapterId) || chapterId <= 0) {
      throw new AppError('chapter_id không hợp lệ.', 400, 'VALIDATION_ERROR');
    }
    if (!title || title.length > 200) {
      throw new AppError('Tiêu đề bài học không hợp lệ.', 400, 'VALIDATION_ERROR');
    }
    if (!rawContentMd.trim()) {
      throw new AppError('Nội dung Markdown bài học không được để trống.', 400, 'VALIDATION_ERROR');
    }
    if (rawContentMd.length > 200000) {
      throw new AppError('Nội dung Markdown bài học vượt quá giới hạn cho phép (200.000 ký tự).', 400, 'VALIDATION_ERROR');
    }
    if (!Number.isInteger(orderIndex) || orderIndex < 1) {
      throw new AppError('order_index phải là số nguyên >= 1.', 400, 'VALIDATION_ERROR');
    }

    const vizCheck = validateVisualizationPayload(
      req.body.visualization_type,
      req.body.visualization_data
    );
    if (!vizCheck.valid) {
      throw new AppError(vizCheck.errors.join(' '), 400, 'INVALID_VISUALIZATION');
    }

    let contentMd = rawContentMd;
    let checkpointList = normalizeCheckpointQuestions(req.body.checkpoint_questions);
    if (checkpointList === null && hasEmbeddedLessonQuestions(rawContentMd)) {
      const split = splitLessonContentAndQuestions(rawContentMd);
      contentMd = split.theoryMd;
      checkpointList = split.checkpointQuestions;
    } else if (hasEmbeddedLessonQuestions(rawContentMd)) {
      contentMd = splitLessonContentAndQuestions(rawContentMd).theoryMd;
    }

    const conn = await pool.getConnection();
    let lessonId;
    try {
      await conn.beginTransaction();
      const [insertRes] = await conn.execute(
        `INSERT INTO lessons
          (chapter_id, title, content_md, visualization_type, visualization_data, order_index)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
          chapterId,
          title,
          contentMd,
          vizCheck.normalizedType,
          vizCheck.normalizedData ? JSON.stringify(vizCheck.normalizedData) : null,
          orderIndex,
        ]
      );
      lessonId = insertRes.insertId;
      if (checkpointList && checkpointList.length > 0) {
        await replaceLessonCheckpointQuestions(conn, lessonId, checkpointList);
      }
      await conn.commit();
    } catch (txErr) {
      await conn.rollback();
      throw txErr;
    } finally {
      conn.release();
    }

    const [[lesson]] = await pool.execute('SELECT * FROM lessons WHERE id = ?', [lessonId]);
    const [savedCheckpoints] = await pool.execute(
      `SELECT id, lesson_id, order_index, question_text, option_a, option_b, option_c, option_d, correct_option, explanation
       FROM lesson_questions WHERE lesson_id = ? ORDER BY order_index ASC, id ASC`,
      [lessonId]
    );

    await recordAuditLog({
      req,
      action: 'ADMIN_LESSON_CREATED',
      category: 'admin',
      targetType: 'lesson',
      targetId: lessonId,
      summary: `Admin tạo bài học mới: "${lesson.title}" (${savedCheckpoints.length} câu checkpoint)`,
      details: {
        chapter_id: chapterId,
        order_index: orderIndex,
        checkpoint_count: savedCheckpoints.length,
        visualization_type: vizCheck.normalizedType,
      },
      statusCode: 201,
    });

    return res.status(201).json({
      lesson: {
        ...lesson,
        visualization_data: parseJsonColumn(lesson.visualization_data),
        checkpoint_count: savedCheckpoints.length,
        checkpoint_questions: savedCheckpoints,
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function updateLesson(req, res, next) {
  try {
    await ensurePlatformTables();
    const id = Number(req.params.id);
    const chapterId = Number(req.body.chapter_id);
    const title = typeof req.body.title === 'string' ? req.body.title.trim() : '';
    const rawContentMd = typeof req.body.content_md === 'string' ? req.body.content_md : '';
    const orderIndex = Number(req.body.order_index);

    if (!Number.isInteger(id) || id <= 0) {
      throw new AppError('Mã bài học không hợp lệ.', 400, 'VALIDATION_ERROR');
    }
    if (!Number.isInteger(chapterId) || chapterId <= 0) {
      throw new AppError('chapter_id không hợp lệ.', 400, 'VALIDATION_ERROR');
    }
    if (!title || title.length > 200) {
      throw new AppError('Tiêu đề bài học không hợp lệ.', 400, 'VALIDATION_ERROR');
    }
    if (!rawContentMd.trim()) {
      throw new AppError('Nội dung Markdown bài học không được để trống.', 400, 'VALIDATION_ERROR');
    }
    if (rawContentMd.length > 200000) {
      throw new AppError('Nội dung Markdown bài học vượt quá giới hạn cho phép (200.000 ký tự).', 400, 'VALIDATION_ERROR');
    }
    if (!Number.isInteger(orderIndex) || orderIndex < 1) {
      throw new AppError('order_index phải là số nguyên >= 1.', 400, 'VALIDATION_ERROR');
    }

    const vizCheck = validateVisualizationPayload(
      req.body.visualization_type,
      req.body.visualization_data
    );
    if (!vizCheck.valid) {
      throw new AppError(vizCheck.errors.join(' '), 400, 'INVALID_VISUALIZATION');
    }

    let contentMd = rawContentMd;
    let checkpointList = normalizeCheckpointQuestions(req.body.checkpoint_questions);
    if (checkpointList === null && hasEmbeddedLessonQuestions(rawContentMd)) {
      const split = splitLessonContentAndQuestions(rawContentMd);
      contentMd = split.theoryMd;
      checkpointList = split.checkpointQuestions;
    } else if (hasEmbeddedLessonQuestions(rawContentMd)) {
      contentMd = splitLessonContentAndQuestions(rawContentMd).theoryMd;
    }

    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      const [result] = await conn.execute(
        `UPDATE lessons
         SET chapter_id = ?, title = ?, content_md = ?,
             visualization_type = ?, visualization_data = ?, order_index = ?
         WHERE id = ?`,
        [
          chapterId,
          title,
          contentMd,
          vizCheck.normalizedType,
          vizCheck.normalizedData ? JSON.stringify(vizCheck.normalizedData) : null,
          orderIndex,
          id,
        ]
      );
      if (result.affectedRows === 0) {
        throw new AppError('Không tìm thấy bài học.', 404, 'LESSON_NOT_FOUND');
      }
      if (checkpointList !== null) {
        await replaceLessonCheckpointQuestions(conn, id, checkpointList);
      }
      await conn.commit();
    } catch (txErr) {
      await conn.rollback();
      throw txErr;
    } finally {
      conn.release();
    }

    const [[lesson]] = await pool.execute('SELECT * FROM lessons WHERE id = ?', [id]);
    const [savedCheckpoints] = await pool.execute(
      `SELECT id, lesson_id, order_index, question_text, option_a, option_b, option_c, option_d, correct_option, explanation
       FROM lesson_questions WHERE lesson_id = ? ORDER BY order_index ASC, id ASC`,
      [id]
    );

    await recordAuditLog({
      req,
      action: 'ADMIN_LESSON_UPDATED',
      category: 'admin',
      targetType: 'lesson',
      targetId: id,
      summary: `Admin cập nhật bài học #${id}: "${lesson.title}" (${savedCheckpoints.length} câu checkpoint)`,
      details: {
        chapter_id: chapterId,
        order_index: orderIndex,
        checkpoint_count: savedCheckpoints.length,
        visualization_type: vizCheck.normalizedType,
      },
      statusCode: 200,
    });

    return res.json({
      lesson: {
        ...lesson,
        visualization_data: parseJsonColumn(lesson.visualization_data),
        checkpoint_count: savedCheckpoints.length,
        checkpoint_questions: savedCheckpoints,
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function deleteLesson(req, res, next) {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      throw new AppError('Mã bài học không hợp lệ.', 400, 'VALIDATION_ERROR');
    }

    const [[existing]] = await pool.execute('SELECT id, title FROM lessons WHERE id = ?', [id]);
    const [result] = await pool.execute('DELETE FROM lessons WHERE id = ?', [id]);
    if (result.affectedRows === 0) {
      throw new AppError('Không tìm thấy bài học.', 404, 'LESSON_NOT_FOUND');
    }

    await recordAuditLog({
      req,
      action: 'ADMIN_LESSON_DELETED',
      category: 'admin',
      targetType: 'lesson',
      targetId: id,
      summary: `Admin xóa bài học #${id}: "${existing?.title || ''}"`,
      statusCode: 200,
    });

    return res.json({ deleted: true, id });
  } catch (err) {
    return next(err);
  }
}

// ==================== Questions CRUD ====================

export async function listQuestions(req, res, next) {
  try {
    const conditions = [];
    const params = [];

    if (req.query.chapterId) {
      const chId = Number(req.query.chapterId);
      if (Number.isInteger(chId) && chId > 0) {
        conditions.push('q.chapter_id = ?');
        params.push(chId);
      }
    }

    if (req.query.difficulty && VALID_DIFFICULTIES.has(String(req.query.difficulty))) {
      conditions.push('q.difficulty = ?');
      params.push(String(req.query.difficulty));
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const [rows] = await pool.execute(
      `SELECT q.*, c.title AS chapter_title
       FROM questions q
       INNER JOIN chapters c ON c.id = q.chapter_id
       ${whereClause}
       ORDER BY q.chapter_id ASC, q.id ASC`,
      params
    );

    return res.json({ questions: rows });
  } catch (err) {
    return next(err);
  }
}

function validateQuestionPayload(body) {
  const chapterId = Number(body.chapter_id);
  const questionText = typeof body.question_text === 'string' ? body.question_text.trim() : '';
  const optionA = typeof body.option_a === 'string' ? body.option_a.trim() : '';
  const optionB = typeof body.option_b === 'string' ? body.option_b.trim() : '';
  const optionC = typeof body.option_c === 'string' ? body.option_c.trim() : '';
  const optionD = typeof body.option_d === 'string' ? body.option_d.trim() : '';
  const correctOption =
    typeof body.correct_option === 'string' ? body.correct_option.trim().toUpperCase() : '';
  const explanation = typeof body.explanation === 'string' ? body.explanation.trim() : '';
  const difficulty =
    typeof body.difficulty === 'string' ? body.difficulty.trim().toLowerCase() : 'medium';

  if (!Number.isInteger(chapterId) || chapterId <= 0) {
    throw new AppError('chapter_id không hợp lệ.', 400, 'VALIDATION_ERROR');
  }
  if (!questionText || !optionA || !optionB || !optionC || !optionD || !explanation) {
    throw new AppError(
      'Vui lòng nhập đầy đủ đề bài, 4 đáp án A/B/C/D và lời giải chi tiết.',
      400,
      'VALIDATION_ERROR'
    );
  }
  if (questionText.length > 4000 || explanation.length > 4000) {
    throw new AppError('Đề bài hoặc lời giải quá dài (tối đa 4.000 ký tự).', 400, 'VALIDATION_ERROR');
  }
  if (
    optionA.length > 1000 ||
    optionB.length > 1000 ||
    optionC.length > 1000 ||
    optionD.length > 1000
  ) {
    throw new AppError('Mỗi đáp án A/B/C/D tối đa 1.000 ký tự.', 400, 'VALIDATION_ERROR');
  }
  if (!VALID_OPTIONS.has(correctOption)) {
    throw new AppError('correct_option phải là A, B, C hoặc D.', 400, 'VALIDATION_ERROR');
  }
  if (!VALID_DIFFICULTIES.has(difficulty)) {
    throw new AppError("difficulty phải là 'easy', 'medium' hoặc 'hard'.", 400, 'VALIDATION_ERROR');
  }

  return {
    chapterId,
    questionText,
    optionA,
    optionB,
    optionC,
    optionD,
    correctOption,
    explanation,
    difficulty,
  };
}

export async function createQuestion(req, res, next) {
  try {
    const q = validateQuestionPayload(req.body);
    const [insertRes] = await pool.execute(
      `INSERT INTO questions
        (chapter_id, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, difficulty)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        q.chapterId,
        q.questionText,
        q.optionA,
        q.optionB,
        q.optionC,
        q.optionD,
        q.correctOption,
        q.explanation,
        q.difficulty,
      ]
    );

    const [[question]] = await pool.execute('SELECT * FROM questions WHERE id = ?', [
      insertRes.insertId,
    ]);

    await recordAuditLog({
      req,
      action: 'ADMIN_QUESTION_CREATED',
      category: 'admin',
      targetType: 'question',
      targetId: question.id,
      summary: `Admin thêm câu hỏi mới #${question.id} (Chương ${q.chapterId}, ${q.difficulty})`,
      details: { chapter_id: q.chapterId, difficulty: q.difficulty, correct_option: q.correctOption },
      statusCode: 201,
    });

    return res.status(201).json({ question });
  } catch (err) {
    return next(err);
  }
}

export async function updateQuestion(req, res, next) {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      throw new AppError('Mã câu hỏi không hợp lệ.', 400, 'VALIDATION_ERROR');
    }

    const q = validateQuestionPayload(req.body);
    const [result] = await pool.execute(
      `UPDATE questions
       SET chapter_id = ?, question_text = ?, option_a = ?, option_b = ?, option_c = ?, option_d = ?,
           correct_option = ?, explanation = ?, difficulty = ?
       WHERE id = ?`,
      [
        q.chapterId,
        q.questionText,
        q.optionA,
        q.optionB,
        q.optionC,
        q.optionD,
        q.correctOption,
        q.explanation,
        q.difficulty,
        id,
      ]
    );
    if (result.affectedRows === 0) {
      throw new AppError('Không tìm thấy câu hỏi.', 404, 'QUESTION_NOT_FOUND');
    }

    const [[question]] = await pool.execute('SELECT * FROM questions WHERE id = ?', [id]);

    await recordAuditLog({
      req,
      action: 'ADMIN_QUESTION_UPDATED',
      category: 'admin',
      targetType: 'question',
      targetId: id,
      summary: `Admin cập nhật câu hỏi #${id} (Chương ${q.chapterId})`,
      details: { chapter_id: q.chapterId, difficulty: q.difficulty, correct_option: q.correctOption },
      statusCode: 200,
    });

    return res.json({ question });
  } catch (err) {
    return next(err);
  }
}

export async function deleteQuestion(req, res, next) {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      throw new AppError('Mã câu hỏi không hợp lệ.', 400, 'VALIDATION_ERROR');
    }

    const [result] = await pool.execute('DELETE FROM questions WHERE id = ?', [id]);
    if (result.affectedRows === 0) {
      throw new AppError('Không tìm thấy câu hỏi.', 404, 'QUESTION_NOT_FOUND');
    }

    await recordAuditLog({
      req,
      action: 'ADMIN_QUESTION_DELETED',
      category: 'admin',
      targetType: 'question',
      targetId: id,
      summary: `Admin xóa câu hỏi #${id} khỏi ngân hàng`,
      statusCode: 200,
    });

    return res.json({ deleted: true, id });
  } catch (err) {
    return next(err);
  }
}

// ==================== AI Accuracy KPI & Overview ====================

export async function getAiStats(_req, res, next) {
  try {
    await ensurePlatformTables();
    const [[aiAgg]] = await pool.execute(
      `SELECT
        COUNT(*) AS totalInteractions,
        SUM(CASE WHEN is_helpful IS NOT NULL THEN 1 ELSE 0 END) AS totalRated,
        SUM(CASE WHEN is_helpful = 1 THEN 1 ELSE 0 END) AS helpfulCount,
        SUM(CASE WHEN is_helpful = 0 THEN 1 ELSE 0 END) AS inaccurateCount
      FROM ai_chat_logs`
    );

    const [[counts]] = await pool.execute(
      `SELECT
        (SELECT COUNT(*) FROM chapters) AS chapterCount,
        (SELECT COUNT(*) FROM lessons) AS lessonCount,
        (SELECT COUNT(*) FROM questions) AS questionCount,
        (SELECT COUNT(*) FROM users WHERE role = 'student') AS studentCount,
        (SELECT COUNT(*) FROM audit_logs) AS auditLogCount`
    );

    const totalInteractions = Number(aiAgg.totalInteractions || 0);
    const totalRated = Number(aiAgg.totalRated || 0);
    const helpfulCount = Number(aiAgg.helpfulCount || 0);
    const inaccurateCount = Number(aiAgg.inaccurateCount || 0);
    const accuracyRate =
      totalRated > 0 ? Number(((helpfulCount / totalRated) * 100).toFixed(2)) : null;
    const targetThreshold = 80;

    return res.json({
      totalInteractions,
      totalRated,
      helpfulCount,
      inaccurateCount,
      accuracyRate,
      targetThreshold,
      meetsKpi: accuracyRate !== null ? accuracyRate >= targetThreshold : null,
      overview: {
        chapterCount: Number(counts.chapterCount || 0),
        lessonCount: Number(counts.lessonCount || 0),
        questionCount: Number(counts.questionCount || 0),
        studentCount: Number(counts.studentCount || 0),
        auditLogCount: Number(counts.auditLogCount || 0),
      },
    });
  } catch (err) {
    return next(err);
  }
}

// ==================== Immutable Audit Logs (Read-Only) ====================

export async function listAuditLogs(req, res, next) {
  try {
    const result = await queryAuditLogs({
      page: req.query.page,
      limit: req.query.limit,
      search: req.query.search,
      category: req.query.category,
      action: req.query.action,
      actorRole: req.query.actorRole,
      dateFrom: req.query.dateFrom,
      dateTo: req.query.dateTo,
    });
    return res.json(result);
  } catch (err) {
    return next(err);
  }
}

export async function rejectAuditLogMutation(req, res) {
  await recordAuditLog({
    req,
    action: 'ADMIN_AUDIT_LOG_TAMPER_BLOCKED',
    category: 'admin',
    targetType: 'audit_log',
    targetId: req.params?.id || null,
    summary: `Chặn yêu cầu ${req.method} trái phép vào nhật ký hoạt động bất biến`,
    details: { method: req.method, path: req.originalUrl },
    statusCode: 405,
  });

  return res.status(405).json({
    message: 'Nhật ký hoạt động chỉ được phép xem, không thể chỉnh sửa hoặc xóa.',
    code: 'AUDIT_LOG_IMMUTABLE',
  });
}
