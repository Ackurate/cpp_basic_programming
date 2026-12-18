import { parseJsonColumn, pool } from '../config/db.js';
import { env } from '../config/env.js';
import { getOpenAIClient } from '../config/openai.js';
import { AppError } from '../middleware/errorHandler.js';
import { ensureAiTutorTables } from '../services/aiTutorSchemaService.js';
import { recordAuditLog } from '../services/auditLogService.js';
import {
  buildExerciseGenerationMessages,
  buildExerciseReviewMessages,
  buildStudyPlanMessages,
  buildTutorChatMessages,
  parseExerciseReview,
  parseGeneratedExercise,
  stripThinkingBlocks,
} from '../services/aiTutorService.js';

const VALID_MODES = new Set(['qa', 'exercise', 'study_plan']);
const VALID_DIFFICULTIES = new Set(['easy', 'medium', 'hard']);
const VALID_EXERCISE_TYPES = new Set(['coding', 'debug', 'trace_output']);

const DEFAULT_TITLES = {
  qa: 'Hỏi đáp & Debug C++',
  exercise: 'Luyện bài tập C++',
  study_plan: 'Lộ trình ôn tập cá nhân',
};

async function callTutorLlm(messages, { temperature = 0.35, maxTokens = 4096 } = {}) {
  const client = getOpenAIClient();
  try {
    const completion = await client.chat.completions.create({
      model: env.nvidiaModel,
      messages,
      temperature,
      max_tokens: maxTokens,
    });
    const choice = completion.choices?.[0];
    let content = stripThinkingBlocks(choice?.message?.content || '');

    if (!content) {
      console.warn('[AI_TUTOR_EMPTY_CONTENT]', {
        model: env.nvidiaModel,
        finishReason: choice?.finish_reason || null,
        hasReasoning: Boolean(choice?.message?.reasoning_content),
      });

      const retryCompletion = await client.chat.completions.create({
        model: env.nvidiaModel,
        messages: [
          ...messages,
          {
            role: 'user',
            content: 'Hãy trả lời trực tiếp vào nội dung chính (ngắn gọn, đúng định dạng yêu cầu).',
          },
        ],
        temperature,
        max_tokens: Math.max(maxTokens * 2, 6144),
      });
      const retryChoice = retryCompletion.choices?.[0];
      content = stripThinkingBlocks(retryChoice?.message?.content || '');

      if (!content) {
        console.warn('[AI_TUTOR_EMPTY_CONTENT_RETRY]', {
          model: env.nvidiaModel,
          finishReason: retryChoice?.finish_reason || null,
          hasReasoning: Boolean(retryChoice?.message?.reasoning_content),
        });
        throw new AppError('Gia sư AI trả về phản hồi rỗng. Vui lòng thử lại.', 502, 'AI_EMPTY_RESPONSE');
      }
    }
    return content;
  } catch (aiErr) {
    if (aiErr instanceof AppError) throw aiErr;
    console.error('[AI_TUTOR_UPSTREAM_ERROR]', aiErr?.status || 'UNKNOWN', aiErr?.message || aiErr);
    const isTimeout =
      aiErr?.name === 'APIConnectionTimeoutError' ||
      aiErr?.code === 'ETIMEDOUT' ||
      aiErr?.status === 504;
    throw new AppError(
      isTimeout
        ? 'Gia sư AI phản hồi quá thời gian chờ. Vui lòng thử lại sau ít phút.'
        : 'Không thể kết nối tới dịch vụ Gia sư AI lúc này. Vui lòng thử lại sau.',
      isTimeout ? 504 : 502,
      isTimeout ? 'AI_TIMEOUT' : 'AI_UPSTREAM_ERROR'
    );
  }
}

async function assertOwnedSession(sessionId, userId) {
  const [rows] = await pool.execute(
    `SELECT
      s.id,
      s.user_id,
      s.title,
      s.mode,
      s.chapter_id,
      s.lesson_id,
      s.created_at,
      s.updated_at,
      c.title AS chapter_title,
      l.title AS lesson_title
    FROM ai_tutor_sessions s
    LEFT JOIN chapters c ON c.id = s.chapter_id
    LEFT JOIN lessons l ON l.id = s.lesson_id
    WHERE s.id = ?`,
    [sessionId]
  );

  if (rows.length === 0) {
    throw new AppError('Không tìm thấy phiên làm việc với Gia sư AI.', 404, 'SESSION_NOT_FOUND');
  }
  if (rows[0].user_id !== userId) {
    throw new AppError('Bạn không có quyền truy cập phiên Gia sư AI này.', 403, 'FORBIDDEN');
  }
  return rows[0];
}

function serializeExercise(row) {
  const hints = parseJsonColumn(row.hints_json) || [];
  const revealed = Math.max(0, Math.min(hints.length, Number(row.revealed_hints || 0)));
  return {
    id: row.id,
    session_id: row.session_id,
    chapter_id: row.chapter_id,
    chapter_title: row.chapter_title || null,
    difficulty: row.difficulty,
    exercise_type: row.exercise_type,
    title: row.title,
    prompt_md: row.prompt_md,
    total_hints: hints.length,
    revealed_hints: revealed,
    visible_hints: hints.slice(0, revealed),
    latest_submission: row.latest_submission,
    latest_feedback_md: row.latest_feedback_md,
    status: row.status,
    score: row.score !== null && row.score !== undefined ? Number(row.score) : null,
    attempts: Number(row.attempts || 0),
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

/**
 * GET /api/ai/tutor/sessions
 */
export async function listTutorSessions(req, res, next) {
  try {
    await ensureAiTutorTables();
    const [rows] = await pool.execute(
      `SELECT
        s.id,
        s.title,
        s.mode,
        s.chapter_id,
        s.lesson_id,
        s.created_at,
        s.updated_at,
        c.title AS chapter_title,
        l.title AS lesson_title,
        (SELECT COUNT(*) FROM ai_tutor_messages m WHERE m.session_id = s.id) AS message_count,
        (SELECT COUNT(*) FROM ai_tutor_exercises e WHERE e.session_id = s.id) AS exercise_count
      FROM ai_tutor_sessions s
      LEFT JOIN chapters c ON c.id = s.chapter_id
      LEFT JOIN lessons l ON l.id = s.lesson_id
      WHERE s.user_id = ?
      ORDER BY s.updated_at DESC, s.id DESC`,
      [req.user.id]
    );

    return res.json({
      sessions: rows.map((r) => ({
        ...r,
        message_count: Number(r.message_count || 0),
        exercise_count: Number(r.exercise_count || 0),
      })),
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/ai/tutor/sessions
 */
export async function createTutorSession(req, res, next) {
  try {
    await ensureAiTutorTables();
    const mode = typeof req.body.mode === 'string' && VALID_MODES.has(req.body.mode)
      ? req.body.mode
      : 'qa';
    const rawTitle = typeof req.body.title === 'string' ? req.body.title.trim() : '';
    const title = (rawTitle || DEFAULT_TITLES[mode]).slice(0, 200);

    const chapterId = req.body.chapter_id ? Number(req.body.chapter_id) : null;
    const lessonId = req.body.lesson_id ? Number(req.body.lesson_id) : null;

    if (chapterId !== null && (!Number.isInteger(chapterId) || chapterId <= 0)) {
      throw new AppError('chapter_id không hợp lệ.', 400, 'VALIDATION_ERROR');
    }
    if (lessonId !== null && (!Number.isInteger(lessonId) || lessonId <= 0)) {
      throw new AppError('lesson_id không hợp lệ.', 400, 'VALIDATION_ERROR');
    }

    let resolvedChapterId = chapterId;
    if (lessonId !== null) {
      const [lessonRows] = await pool.execute('SELECT id, chapter_id FROM lessons WHERE id = ?', [
        lessonId,
      ]);
      if (lessonRows.length === 0) {
        throw new AppError('Không tìm thấy bài học được chọn.', 404, 'LESSON_NOT_FOUND');
      }
      if (!resolvedChapterId) {
        resolvedChapterId = lessonRows[0].chapter_id;
      }
    } else if (resolvedChapterId !== null) {
      const [chapRows] = await pool.execute('SELECT id FROM chapters WHERE id = ?', [resolvedChapterId]);
      if (chapRows.length === 0) {
        throw new AppError('Không tìm thấy chương học được chọn.', 404, 'CHAPTER_NOT_FOUND');
      }
    }

    const [insertRes] = await pool.execute(
      `INSERT INTO ai_tutor_sessions (user_id, title, mode, chapter_id, lesson_id)
       VALUES (?, ?, ?, ?, ?)`,
      [req.user.id, title, mode, resolvedChapterId, lessonId]
    );

    const session = await assertOwnedSession(insertRes.insertId, req.user.id);
    await recordAuditLog({
      req,
      action: 'TUTOR_SESSION_CREATED',
      category: 'ai',
      targetType: 'tutor_session',
      targetId: session.id,
      summary: `Tạo phiên Gia sư AI: "${session.title}" (${mode})`,
      details: { mode, chapter_id: resolvedChapterId, lesson_id: lessonId },
      statusCode: 201,
    });
    return res.status(201).json({ session });
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/ai/tutor/sessions/:sessionId
 */
export async function getTutorSessionDetail(req, res, next) {
  try {
    await ensureAiTutorTables();
    const sessionId = Number(req.params.sessionId);
    if (!Number.isInteger(sessionId) || sessionId <= 0) {
      throw new AppError('Mã phiên Gia sư AI không hợp lệ.', 400, 'VALIDATION_ERROR');
    }

    const session = await assertOwnedSession(sessionId, req.user.id);

    const [messages] = await pool.execute(
      `SELECT id, session_id, role, content, message_type, metadata, is_helpful, created_at
       FROM ai_tutor_messages
       WHERE session_id = ?
       ORDER BY id ASC`,
      [sessionId]
    );

    const [exercises] = await pool.execute(
      `SELECT
        e.*,
        c.title AS chapter_title
       FROM ai_tutor_exercises e
       LEFT JOIN chapters c ON c.id = e.chapter_id
       WHERE e.session_id = ?
       ORDER BY e.id DESC`,
      [sessionId]
    );

    return res.json({
      session,
      messages: messages.map((m) => ({
        ...m,
        metadata: parseJsonColumn(m.metadata),
      })),
      exercises: exercises.map(serializeExercise),
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * PATCH /api/ai/tutor/sessions/:sessionId
 */
export async function updateTutorSession(req, res, next) {
  try {
    await ensureAiTutorTables();
    const sessionId = Number(req.params.sessionId);
    if (!Number.isInteger(sessionId) || sessionId <= 0) {
      throw new AppError('Mã phiên Gia sư AI không hợp lệ.', 400, 'VALIDATION_ERROR');
    }

    const existing = await assertOwnedSession(sessionId, req.user.id);
    const updates = [];
    const params = [];

    if (typeof req.body.title === 'string') {
      const trimmed = req.body.title.trim();
      if (!trimmed) {
        throw new AppError('Tên phiên không được để trống.', 400, 'VALIDATION_ERROR');
      }
      updates.push('title = ?');
      params.push(trimmed.slice(0, 200));
    }

    if (req.body.mode !== undefined) {
      if (!VALID_MODES.has(req.body.mode)) {
        throw new AppError('mode không hợp lệ.', 400, 'VALIDATION_ERROR');
      }
      updates.push('mode = ?');
      params.push(req.body.mode);
    }

    if (req.body.chapter_id !== undefined) {
      const chId = req.body.chapter_id === null ? null : Number(req.body.chapter_id);
      if (chId !== null && (!Number.isInteger(chId) || chId <= 0)) {
        throw new AppError('chapter_id không hợp lệ.', 400, 'VALIDATION_ERROR');
      }
      if (chId !== null) {
        const [chapRows] = await pool.execute('SELECT id FROM chapters WHERE id = ?', [chId]);
        if (chapRows.length === 0) {
          throw new AppError('Không tìm thấy chương học được chọn.', 404, 'CHAPTER_NOT_FOUND');
        }
      }
      updates.push('chapter_id = ?');
      params.push(chId);
    }

    if (req.body.lesson_id !== undefined) {
      const lsId = req.body.lesson_id === null ? null : Number(req.body.lesson_id);
      if (lsId !== null && (!Number.isInteger(lsId) || lsId <= 0)) {
        throw new AppError('lesson_id không hợp lệ.', 400, 'VALIDATION_ERROR');
      }
      if (lsId !== null) {
        const [lessonRows] = await pool.execute('SELECT id FROM lessons WHERE id = ?', [lsId]);
        if (lessonRows.length === 0) {
          throw new AppError('Không tìm thấy bài học được chọn.', 404, 'LESSON_NOT_FOUND');
        }
      }
      updates.push('lesson_id = ?');
      params.push(lsId);
    }

    if (updates.length > 0) {
      params.push(sessionId);
      await pool.execute(`UPDATE ai_tutor_sessions SET ${updates.join(', ')} WHERE id = ?`, params);
    }

    const updated = await assertOwnedSession(existing.id, req.user.id);
    await recordAuditLog({
      req,
      action: 'TUTOR_SESSION_UPDATED',
      category: 'ai',
      targetType: 'tutor_session',
      targetId: updated.id,
      summary: `Cập nhật phiên Gia sư AI #${updated.id}: "${updated.title}"`,
      details: { mode: updated.mode, chapter_id: updated.chapter_id, lesson_id: updated.lesson_id },
      statusCode: 200,
    });
    return res.json({ session: updated });
  } catch (err) {
    return next(err);
  }
}

/**
 * DELETE /api/ai/tutor/sessions/:sessionId
 */
export async function deleteTutorSession(req, res, next) {
  try {
    await ensureAiTutorTables();
    const sessionId = Number(req.params.sessionId);
    if (!Number.isInteger(sessionId) || sessionId <= 0) {
      throw new AppError('Mã phiên Gia sư AI không hợp lệ.', 400, 'VALIDATION_ERROR');
    }

    const existing = await assertOwnedSession(sessionId, req.user.id);
    await pool.execute('DELETE FROM ai_tutor_sessions WHERE id = ?', [sessionId]);
    await recordAuditLog({
      req,
      action: 'TUTOR_SESSION_DELETED',
      category: 'ai',
      targetType: 'tutor_session',
      targetId: sessionId,
      summary: `Xóa phiên Gia sư AI #${sessionId}: "${existing.title}"`,
      statusCode: 200,
    });
    return res.json({ deleted: true, id: sessionId });
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/ai/tutor/sessions/:sessionId/messages
 * Multi-turn Q&A and code debugging with optional chapter/lesson context.
 */
export async function sendTutorMessage(req, res, next) {
  try {
    await ensureAiTutorTables();
    const sessionId = Number(req.params.sessionId);
    if (!Number.isInteger(sessionId) || sessionId <= 0) {
      throw new AppError('Mã phiên Gia sư AI không hợp lệ.', 400, 'VALIDATION_ERROR');
    }

    const session = await assertOwnedSession(sessionId, req.user.id);
    const userPrompt = typeof req.body.prompt === 'string' ? req.body.prompt.trim() : '';
    if (!userPrompt) {
      throw new AppError('Vui lòng nhập câu hỏi hoặc đoạn code gửi Gia sư AI.', 400, 'VALIDATION_ERROR');
    }
    if (userPrompt.length > 6000) {
      throw new AppError('Nội dung câu hỏi hoặc code gửi Gia sư AI quá dài (tối đa 6.000 ký tự).', 400, 'VALIDATION_ERROR');
    }

    const effectiveChapterId =
      req.body.chapter_id !== undefined
        ? req.body.chapter_id === null
          ? null
          : Number(req.body.chapter_id)
        : session.chapter_id;
    const effectiveLessonId =
      req.body.lesson_id !== undefined
        ? req.body.lesson_id === null
          ? null
          : Number(req.body.lesson_id)
        : session.lesson_id;

    let chapterContext = null;
    if (effectiveChapterId) {
      const [chapRows] = await pool.execute('SELECT id, title, description FROM chapters WHERE id = ?', [
        effectiveChapterId,
      ]);
      if (chapRows.length > 0) {
        const [lessonTitleRows] = await pool.execute(
          'SELECT title FROM lessons WHERE chapter_id = ? ORDER BY order_index ASC',
          [effectiveChapterId]
        );
        chapterContext = {
          ...chapRows[0],
          lessonTitles: lessonTitleRows.map((l) => l.title),
        };
      }
    }

    let lessonContext = null;
    if (effectiveLessonId) {
      const [lessonRows] = await pool.execute(
        'SELECT id, title, content_md FROM lessons WHERE id = ?',
        [effectiveLessonId]
      );
      if (lessonRows.length > 0) {
        lessonContext = lessonRows[0];
      }
    }

    const [historyRows] = await pool.execute(
      `SELECT role, content
       FROM ai_tutor_messages
       WHERE session_id = ?
       ORDER BY id DESC
       LIMIT 10`,
      [sessionId]
    );
    const historyMessages = historyRows.reverse();

    const messages = buildTutorChatMessages({
      userPrompt,
      historyMessages,
      chapterContext,
      lessonContext,
    });

    const aiResponse = await callTutorLlm(messages, { temperature: 0.3, maxTokens: 3072 });

    const [userInsert] = await pool.execute(
      `INSERT INTO ai_tutor_messages (session_id, role, content, message_type)
       VALUES (?, 'user', ?, 'chat')`,
      [sessionId, userPrompt]
    );
    const [assistantInsert] = await pool.execute(
      `INSERT INTO ai_tutor_messages (session_id, role, content, message_type)
       VALUES (?, 'assistant', ?, 'chat')`,
      [sessionId, aiResponse]
    );

    const shouldAutoTitle =
      historyRows.length === 0 && Object.values(DEFAULT_TITLES).includes(session.title);
    if (shouldAutoTitle) {
      const autoTitle = userPrompt.replace(/\s+/g, ' ').slice(0, 56);
      await pool.execute('UPDATE ai_tutor_sessions SET title = ?, updated_at = NOW() WHERE id = ?', [
        autoTitle,
        sessionId,
      ]);
    } else {
      await pool.execute('UPDATE ai_tutor_sessions SET updated_at = NOW() WHERE id = ?', [sessionId]);
    }

    const [insertedRows] = await pool.execute(
      `SELECT id, session_id, role, content, message_type, metadata, is_helpful, created_at
       FROM ai_tutor_messages
       WHERE id IN (?, ?)
       ORDER BY id ASC`,
      [userInsert.insertId, assistantInsert.insertId]
    );

    await recordAuditLog({
      req,
      action: 'TUTOR_MESSAGE_SENT',
      category: 'ai',
      targetType: 'tutor_session',
      targetId: sessionId,
      summary: `Gửi câu hỏi trong phiên Gia sư AI #${sessionId}`,
      details: {
        chapter_id: effectiveChapterId,
        lesson_id: effectiveLessonId,
        prompt_preview: userPrompt.slice(0, 160),
      },
      statusCode: 201,
    });

    return res.status(201).json({
      messages: insertedRows.map((m) => ({
        ...m,
        metadata: parseJsonColumn(m.metadata),
      })),
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/ai/tutor/sessions/:sessionId/exercises
 * Generates and persists a new C++ exercise with 3 progressive hints.
 */
export async function generateTutorExercise(req, res, next) {
  try {
    await ensureAiTutorTables();
    const sessionId = Number(req.params.sessionId);
    if (!Number.isInteger(sessionId) || sessionId <= 0) {
      throw new AppError('Mã phiên Gia sư AI không hợp lệ.', 400, 'VALIDATION_ERROR');
    }

    const session = await assertOwnedSession(sessionId, req.user.id);
    const difficulty = VALID_DIFFICULTIES.has(req.body.difficulty) ? req.body.difficulty : 'medium';
    const exerciseType = VALID_EXERCISE_TYPES.has(req.body.exercise_type)
      ? req.body.exercise_type
      : 'coding';
    const focusTopic = typeof req.body.focus_topic === 'string' ? req.body.focus_topic.trim() : '';
    if (focusTopic.length > 200) {
      throw new AppError('Chủ đề trọng tâm quá dài (tối đa 200 ký tự).', 400, 'VALIDATION_ERROR');
    }
    const chapterId =
      req.body.chapter_id !== undefined
        ? req.body.chapter_id === null
          ? null
          : Number(req.body.chapter_id)
        : session.chapter_id;

    let chapterTitle = '';
    let chapterDescription = '';
    let lessonTitles = [];
    if (chapterId) {
      const [chapRows] = await pool.execute('SELECT id, title, description FROM chapters WHERE id = ?', [
        chapterId,
      ]);
      if (chapRows.length > 0) {
        chapterTitle = chapRows[0].title;
        chapterDescription = chapRows[0].description || '';
        const [lessonRows] = await pool.execute(
          'SELECT title FROM lessons WHERE chapter_id = ? ORDER BY order_index ASC',
          [chapterId]
        );
        lessonTitles = lessonRows.map((l) => l.title);
      }
    }

    const messages = buildExerciseGenerationMessages({
      chapterTitle,
      chapterDescription,
      lessonTitles,
      difficulty,
      exerciseType,
      focusTopic,
    });

    const rawText = await callTutorLlm(messages, { temperature: 0.45, maxTokens: 4096 });
    const parsed = parseGeneratedExercise(
      rawText,
      chapterTitle ? `Bài tập: ${chapterTitle}` : 'Bài tập luyện tập C++'
    );

    const [insertRes] = await pool.execute(
      `INSERT INTO ai_tutor_exercises
        (session_id, user_id, chapter_id, difficulty, exercise_type, title, prompt_md, hints_json, revealed_hints, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, 'assigned')`,
      [
        sessionId,
        req.user.id,
        chapterId || null,
        difficulty,
        exerciseType,
        parsed.title,
        parsed.prompt_md,
        JSON.stringify(parsed.hints),
      ]
    );

    await pool.execute(
      `INSERT INTO ai_tutor_messages (session_id, role, content, message_type, metadata)
       VALUES (?, 'assistant', ?, 'exercise_prompt', ?)`,
      [
        sessionId,
        `### Bài tập mới: ${parsed.title}\n\n${parsed.prompt_md}`,
        JSON.stringify({
          exerciseId: insertRes.insertId,
          difficulty,
          exerciseType,
        }),
      ]
    );

    await pool.execute('UPDATE ai_tutor_sessions SET updated_at = NOW() WHERE id = ?', [sessionId]);

    const [exRows] = await pool.execute(
      `SELECT e.*, c.title AS chapter_title
       FROM ai_tutor_exercises e
       LEFT JOIN chapters c ON c.id = e.chapter_id
       WHERE e.id = ?`,
      [insertRes.insertId]
    );

    await recordAuditLog({
      req,
      action: 'TUTOR_EXERCISE_GENERATED',
      category: 'ai',
      targetType: 'tutor_exercise',
      targetId: insertRes.insertId,
      summary: `Gia sư AI giao bài tập "${parsed.title}" (${difficulty})`,
      details: { session_id: sessionId, chapter_id: chapterId || null, difficulty, exercise_type: exerciseType },
      statusCode: 201,
    });

    return res.status(201).json({
      exercise: serializeExercise(exRows[0]),
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/ai/tutor/exercises/:exerciseId/hint
 * Reveals the next progressive hint (up to total hints).
 */
export async function revealExerciseHint(req, res, next) {
  try {
    await ensureAiTutorTables();
    const exerciseId = Number(req.params.exerciseId);
    if (!Number.isInteger(exerciseId) || exerciseId <= 0) {
      throw new AppError('Mã bài tập không hợp lệ.', 400, 'VALIDATION_ERROR');
    }

    const [rows] = await pool.execute(
      `SELECT e.*, c.title AS chapter_title
       FROM ai_tutor_exercises e
       LEFT JOIN chapters c ON c.id = e.chapter_id
       WHERE e.id = ?`,
      [exerciseId]
    );
    if (rows.length === 0) {
      throw new AppError('Không tìm thấy bài tập.', 404, 'EXERCISE_NOT_FOUND');
    }
    if (rows[0].user_id !== req.user.id) {
      throw new AppError('Bạn không có quyền truy cập bài tập này.', 403, 'FORBIDDEN');
    }

    const hints = parseJsonColumn(rows[0].hints_json) || [];
    const currentRevealed = Number(rows[0].revealed_hints || 0);
    const nextRevealed = Math.min(hints.length, currentRevealed + 1);

    if (nextRevealed !== currentRevealed) {
      await pool.execute('UPDATE ai_tutor_exercises SET revealed_hints = ? WHERE id = ?', [
        nextRevealed,
        exerciseId,
      ]);
    }

    const [updatedRows] = await pool.execute(
      `SELECT e.*, c.title AS chapter_title
       FROM ai_tutor_exercises e
       LEFT JOIN chapters c ON c.id = e.chapter_id
       WHERE e.id = ?`,
      [exerciseId]
    );

    await recordAuditLog({
      req,
      action: 'TUTOR_HINT_REVEALED',
      category: 'ai',
      targetType: 'tutor_exercise',
      targetId: exerciseId,
      summary: `Mở gợi ý ${nextRevealed}/${hints.length} cho bài tập Gia sư AI #${exerciseId}`,
      details: { revealed_hints: nextRevealed, total_hints: hints.length },
      statusCode: 200,
    });

    return res.json({ exercise: serializeExercise(updatedRows[0]) });
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/ai/tutor/exercises/:exerciseId/submit
 * Submits student C++ code / answer to AI Tutor for line-by-line review & scoring.
 */
export async function submitExerciseSolution(req, res, next) {
  try {
    await ensureAiTutorTables();
    const exerciseId = Number(req.params.exerciseId);
    if (!Number.isInteger(exerciseId) || exerciseId <= 0) {
      throw new AppError('Mã bài tập không hợp lệ.', 400, 'VALIDATION_ERROR');
    }

    const submissionText = typeof req.body.submission === 'string' ? req.body.submission.trim() : '';
    if (!submissionText) {
      throw new AppError('Vui lòng nhập code C++ hoặc lời giải trước khi nộp bài.', 400, 'VALIDATION_ERROR');
    }
    if (submissionText.length > 15000) {
      throw new AppError('Bài làm quá dài (tối đa 15.000 ký tự).', 400, 'VALIDATION_ERROR');
    }

    const [rows] = await pool.execute('SELECT * FROM ai_tutor_exercises WHERE id = ?', [exerciseId]);
    if (rows.length === 0) {
      throw new AppError('Không tìm thấy bài tập.', 404, 'EXERCISE_NOT_FOUND');
    }
    const exercise = rows[0];
    if (exercise.user_id !== req.user.id) {
      throw new AppError('Bạn không có quyền nộp bài tập này.', 403, 'FORBIDDEN');
    }

    const messages = buildExerciseReviewMessages({
      exerciseTitle: exercise.title,
      promptMd: exercise.prompt_md,
      exerciseType: exercise.exercise_type,
      difficulty: exercise.difficulty,
      submissionText,
    });

    const rawReview = await callTutorLlm(messages, { temperature: 0.25, maxTokens: 4096 });
    const parsed = parseExerciseReview(rawReview);

    await pool.execute(
      `UPDATE ai_tutor_exercises
       SET latest_submission = ?,
           latest_feedback_md = ?,
           status = ?,
           score = ?,
           attempts = attempts + 1
       WHERE id = ?`,
      [submissionText, parsed.feedback_md, parsed.status, parsed.score, exerciseId]
    );

    await pool.execute(
      `INSERT INTO ai_tutor_messages (session_id, role, content, message_type, metadata)
       VALUES (?, 'user', ?, 'exercise_review', ?)`,
      [
        exercise.session_id,
        `Nộp bài **${exercise.title}**:\n\`\`\`cpp\n${submissionText}\n\`\`\``,
        JSON.stringify({ exerciseId }),
      ]
    );
    await pool.execute(
      `INSERT INTO ai_tutor_messages (session_id, role, content, message_type, metadata)
       VALUES (?, 'assistant', ?, 'exercise_review', ?)`,
      [
        exercise.session_id,
        parsed.feedback_md,
        JSON.stringify({ exerciseId, status: parsed.status, score: parsed.score }),
      ]
    );
    await pool.execute('UPDATE ai_tutor_sessions SET updated_at = NOW() WHERE id = ?', [
      exercise.session_id,
    ]);

    const [updatedRows] = await pool.execute(
      `SELECT e.*, c.title AS chapter_title
       FROM ai_tutor_exercises e
       LEFT JOIN chapters c ON c.id = e.chapter_id
       WHERE e.id = ?`,
      [exerciseId]
    );

    await recordAuditLog({
      req,
      action: 'TUTOR_EXERCISE_SUBMITTED',
      category: 'ai',
      targetType: 'tutor_exercise',
      targetId: exerciseId,
      summary: `Nộp bài tập Gia sư AI "${exercise.title}": ${parsed.score}/10 (${parsed.status})`,
      details: { status: parsed.status, score: parsed.score },
      statusCode: 200,
    });

    return res.json({
      exercise: serializeExercise(updatedRows[0]),
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * POST /api/ai/tutor/sessions/:sessionId/study-plan
 * Analyzes student progress & quiz scores from MySQL and generates a personalized AI study plan.
 */
export async function generateStudyPlan(req, res, next) {
  try {
    await ensureAiTutorTables();
    const sessionId = Number(req.params.sessionId);
    if (!Number.isInteger(sessionId) || sessionId <= 0) {
      throw new AppError('Mã phiên Gia sư AI không hợp lệ.', 400, 'VALIDATION_ERROR');
    }

    await assertOwnedSession(sessionId, req.user.id);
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

    const [chapterRows] = await pool.execute(
      `SELECT
        c.id,
        c.title,
        c.order_index,
        COUNT(DISTINCT l.id) AS total_lessons,
        COUNT(DISTINCT lp.lesson_id) AS completed_lessons,
        MAX(qr.score) AS best_quiz_score
      FROM chapters c
      LEFT JOIN lessons l ON l.chapter_id = c.id
      LEFT JOIN lesson_progress lp ON lp.lesson_id = l.id AND lp.user_id = ?
      LEFT JOIN quiz_results qr ON qr.chapter_id = c.id AND qr.user_id = ?
      GROUP BY c.id
      ORDER BY c.order_index ASC, c.id ASC`,
      [userId, userId]
    );

    const [quizHistory] = await pool.execute(
      `SELECT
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
      LIMIT 8`,
      [userId]
    );

    const attemptedChapters = chapterRows.filter((c) => c.best_quiz_score !== null).length;
    const avgBestScore =
      attemptedChapters > 0
        ? Number(
            (
              chapterRows
                .filter((c) => c.best_quiz_score !== null)
                .reduce((sum, c) => sum + Number(c.best_quiz_score), 0) / attemptedChapters
            ).toFixed(2)
          )
        : null;

    const progressSummary = {
      completedLessons,
      totalLessons,
      completionRate,
      attemptedChapters,
      totalChapters: chapterRows.length,
      averageBestScore: avgBestScore,
    };

    const chapterBreakdown = chapterRows.map((c) => ({
      id: c.id,
      title: c.title,
      order_index: c.order_index,
      total_lessons: Number(c.total_lessons || 0),
      completed_lessons: Number(c.completed_lessons || 0),
      best_quiz_score: c.best_quiz_score !== null ? Number(c.best_quiz_score) : null,
    }));

    const messages = buildStudyPlanMessages({
      studentName: req.user.full_name || 'Học viên',
      progressSummary,
      chapterBreakdown,
      quizHistory: quizHistory.map((q) => ({ ...q, score: Number(q.score) })),
    });

    const planMd = await callTutorLlm(messages, { temperature: 0.35, maxTokens: 4096 });

    const [msgInsert] = await pool.execute(
      `INSERT INTO ai_tutor_messages (session_id, role, content, message_type, metadata)
       VALUES (?, 'assistant', ?, 'study_plan', ?)`,
      [
        sessionId,
        planMd,
        JSON.stringify({ progressSummary, chapterBreakdown }),
      ]
    );
    await pool.execute('UPDATE ai_tutor_sessions SET updated_at = NOW() WHERE id = ?', [sessionId]);

    const [msgRows] = await pool.execute(
      `SELECT id, session_id, role, content, message_type, metadata, is_helpful, created_at
       FROM ai_tutor_messages
       WHERE id = ?`,
      [msgInsert.insertId]
    );

    await recordAuditLog({
      req,
      action: 'TUTOR_STUDY_PLAN_GENERATED',
      category: 'ai',
      targetType: 'tutor_session',
      targetId: sessionId,
      summary: `Tạo lộ trình ôn tập cá nhân từ Gia sư AI (phiên #${sessionId})`,
      details: { completion_rate: completionRate, attempted_chapters: attemptedChapters },
      statusCode: 201,
    });

    return res.status(201).json({
      progressSummary,
      chapterBreakdown,
      plan_md: planMd,
      message: {
        ...msgRows[0],
        metadata: parseJsonColumn(msgRows[0].metadata),
      },
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * PATCH /api/ai/tutor/messages/:messageId/feedback
 */
export async function rateTutorMessage(req, res, next) {
  try {
    await ensureAiTutorTables();
    const messageId = Number(req.params.messageId);
    if (!Number.isInteger(messageId) || messageId <= 0) {
      throw new AppError('Mã tin nhắn không hợp lệ.', 400, 'VALIDATION_ERROR');
    }
    if (typeof req.body.is_helpful !== 'boolean') {
      throw new AppError('Trường is_helpful phải là boolean.', 400, 'VALIDATION_ERROR');
    }

    const [rows] = await pool.execute(
      `SELECT m.id, s.user_id
       FROM ai_tutor_messages m
       INNER JOIN ai_tutor_sessions s ON s.id = m.session_id
       WHERE m.id = ?`,
      [messageId]
    );
    if (rows.length === 0) {
      throw new AppError('Không tìm thấy tin nhắn.', 404, 'MESSAGE_NOT_FOUND');
    }
    if (rows[0].user_id !== req.user.id) {
      throw new AppError('Bạn không có quyền đánh giá tin nhắn này.', 403, 'FORBIDDEN');
    }

    const rating = req.body.is_helpful ? 1 : 0;
    await pool.execute('UPDATE ai_tutor_messages SET is_helpful = ? WHERE id = ?', [
      rating,
      messageId,
    ]);

    await recordAuditLog({
      req,
      action: 'TUTOR_MESSAGE_RATED',
      category: 'ai',
      targetType: 'tutor_message',
      targetId: messageId,
      summary: `Đánh giá tin nhắn Gia sư AI #${messageId}: ${rating === 1 ? 'Hữu ích' : 'Chưa chính xác'}`,
      details: { message_id: messageId, is_helpful: rating },
      statusCode: 200,
    });

    return res.json({ id: messageId, is_helpful: rating });
  } catch (err) {
    return next(err);
  }
}
