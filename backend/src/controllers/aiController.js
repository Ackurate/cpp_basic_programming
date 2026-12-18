import { pool } from '../config/db.js';
import { env } from '../config/env.js';
import { getOpenAIClient } from '../config/openai.js';
import { AppError } from '../middleware/errorHandler.js';
import { buildLessonScopedMessages } from '../services/aiContextService.js';
import { stripThinkingBlocks } from '../services/aiTutorService.js';
import { recordAuditLog } from '../services/auditLogService.js';

const VALID_CONTEXT_TYPES = new Set(['lesson', 'quiz']);

/**
 * POST /api/ai/chat
 * Queries context from MySQL, builds Lesson-Scoped System Prompt,
 * calls NVIDIA NIM via OpenAI SDK, and persists interaction to `ai_chat_logs`.
 */
export async function chatWithAi(req, res, next) {
  try {
    const contextType =
      typeof req.body.context_type === 'string' ? req.body.context_type.trim() : '';
    const referenceId = Number(req.body.reference_id);
    const userPrompt =
      typeof req.body.user_prompt === 'string' ? req.body.user_prompt.trim() : '';
    const selectedOption =
      typeof req.body.selected_option === 'string' && req.body.selected_option.trim()
        ? req.body.selected_option.trim().toUpperCase()
        : null;

    if (!VALID_CONTEXT_TYPES.has(contextType)) {
      throw new AppError("context_type phải là 'lesson' hoặc 'quiz'.", 400, 'VALIDATION_ERROR');
    }
    if (!Number.isInteger(referenceId) || referenceId <= 0) {
      throw new AppError('reference_id không hợp lệ.', 400, 'VALIDATION_ERROR');
    }
    if (!userPrompt) {
      throw new AppError('Vui lòng nhập câu hỏi cho Trợ lý AI.', 400, 'VALIDATION_ERROR');
    }
    if (userPrompt.length > 4000) {
      throw new AppError('Câu hỏi gửi Trợ lý AI quá dài (tối đa 4.000 ký tự).', 400, 'VALIDATION_ERROR');
    }

    let contextRecord = null;
    if (contextType === 'lesson') {
      const [rows] = await pool.execute(
        'SELECT id, title, content_md FROM lessons WHERE id = ?',
        [referenceId]
      );
      if (rows.length === 0 || !rows[0].content_md || !rows[0].content_md.trim()) {
        throw new AppError(
          'Không tìm thấy bài học hoặc nội dung bài học đang rỗng.',
          404,
          'CONTEXT_NOT_FOUND'
        );
      }
      contextRecord = rows[0];
    } else {
      const [rows] = await pool.execute(
        `SELECT
          id,
          chapter_id,
          question_text,
          option_a,
          option_b,
          option_c,
          option_d,
          correct_option,
          explanation
        FROM questions
        WHERE id = ?`,
        [referenceId]
      );
      if (rows.length === 0 || !rows[0].question_text || !rows[0].question_text.trim()) {
        throw new AppError(
          'Không tìm thấy câu hỏi trắc nghiệm để giải thích.',
          404,
          'CONTEXT_NOT_FOUND'
        );
      }

      if (req.user.role !== 'admin') {
        const [attempts] = await pool.execute(
          'SELECT id FROM quiz_results WHERE user_id = ? AND chapter_id = ? LIMIT 1',
          [req.user.id, rows[0].chapter_id]
        );
        if (attempts.length === 0) {
          throw new AppError(
            'Bạn cần hoàn thành và nộp bài kiểm tra của chương này trước khi hỏi AI giải thích đáp án.',
            403,
            'QUIZ_ATTEMPT_REQUIRED'
          );
        }
      }

      contextRecord = rows[0];
    }

    const messages = buildLessonScopedMessages({
      contextType,
      contextRecord,
      userPrompt,
      selectedOption,
    });

    const client = getOpenAIClient();
    let aiResponseText = '';
    try {
      const completion = await client.chat.completions.create({
        model: env.nvidiaModel,
        messages,
        temperature: 0.3,
        max_tokens: 3072,
      });
      const choice = completion.choices?.[0];
      aiResponseText = stripThinkingBlocks(choice?.message?.content || '');

      if (!aiResponseText && choice?.finish_reason === 'length') {
        const retryCompletion = await client.chat.completions.create({
          model: env.nvidiaModel,
          messages: [
            ...messages,
            {
              role: 'user',
              content: 'Hãy trả lời trực tiếp, súc tích vào trọng tâm câu hỏi.',
            },
          ],
          temperature: 0.3,
          max_tokens: 6144,
        });
        aiResponseText = stripThinkingBlocks(retryCompletion.choices?.[0]?.message?.content || '');
      }
    } catch (aiErr) {
      console.error('[AI_CHAT_UPSTREAM_ERROR]', aiErr?.status || 'UNKNOWN', aiErr?.message || aiErr);
      const isTimeout =
        aiErr?.name === 'APIConnectionTimeoutError' ||
        aiErr?.code === 'ETIMEDOUT' ||
        aiErr?.status === 504;
      throw new AppError(
        isTimeout
          ? 'Trợ lý AI phản hồi quá thời gian chờ. Vui lòng thử lại sau ít phút.'
          : 'Không thể kết nối tới dịch vụ Trợ lý AI lúc này. Vui lòng thử lại sau.',
        isTimeout ? 504 : 502,
        isTimeout ? 'AI_TIMEOUT' : 'AI_UPSTREAM_ERROR'
      );
    }

    if (!aiResponseText) {
      throw new AppError('Trợ lý AI trả về phản hồi rỗng. Vui lòng thử lại.', 502, 'AI_EMPTY_RESPONSE');
    }

    const [insertRes] = await pool.execute(
      `INSERT INTO ai_chat_logs
        (user_id, context_type, reference_id, user_prompt, ai_response, model_used, is_helpful)
      VALUES (?, ?, ?, ?, ?, ?, NULL)`,
      [req.user.id, contextType, referenceId, userPrompt, aiResponseText, env.nvidiaModel]
    );

    await recordAuditLog({
      req,
      action: 'AI_CHAT_ASKED',
      category: 'ai',
      targetType: contextType,
      targetId: referenceId,
      summary: `Hỏi Trợ lý AI (${contextType === 'lesson' ? 'Bài học' : 'Quiz'} #${referenceId})`,
      details: {
        log_id: insertRes.insertId,
        context_type: contextType,
        reference_id: referenceId,
        prompt_preview: userPrompt.slice(0, 160),
        model_used: env.nvidiaModel,
      },
      statusCode: 201,
    });

    return res.status(201).json({
      logId: insertRes.insertId,
      context_type: contextType,
      reference_id: referenceId,
      user_prompt: userPrompt,
      ai_response: aiResponseText,
      model_used: env.nvidiaModel,
      is_helpful: null,
    });
  } catch (err) {
    return next(err);
  }
}

/**
 * GET /api/ai/logs?context_type=lesson&reference_id=15
 * Returns chat history belonging to the authenticated user for the given context.
 */
export async function getAiLogs(req, res, next) {
  try {
    const contextType =
      typeof req.query.context_type === 'string' ? req.query.context_type.trim() : '';
    const referenceId = Number(req.query.reference_id);

    if (!VALID_CONTEXT_TYPES.has(contextType) || !Number.isInteger(referenceId) || referenceId <= 0) {
      throw new AppError('Tham số context_type hoặc reference_id không hợp lệ.', 400, 'VALIDATION_ERROR');
    }

    const [rows] = await pool.execute(
      `SELECT
        id,
        context_type,
        reference_id,
        user_prompt,
        ai_response,
        model_used,
        is_helpful,
        created_at
      FROM ai_chat_logs
      WHERE user_id = ? AND context_type = ? AND reference_id = ?
      ORDER BY id ASC`,
      [req.user.id, contextType, referenceId]
    );

    return res.json({ logs: rows });
  } catch (err) {
    return next(err);
  }
}

/**
 * PATCH /api/ai/logs/:id/feedback
 * Updates `is_helpful` (1 or 0) for an AI chat log owned by `req.user.id`.
 */
export async function submitAiFeedback(req, res, next) {
  try {
    const logId = Number(req.params.id);
    if (!Number.isInteger(logId) || logId <= 0) {
      throw new AppError('Mã nhật ký AI không hợp lệ.', 400, 'VALIDATION_ERROR');
    }

    if (typeof req.body.is_helpful !== 'boolean') {
      throw new AppError('Trường is_helpful phải là boolean (true/false).', 400, 'VALIDATION_ERROR');
    }

    const [rows] = await pool.execute('SELECT id, user_id FROM ai_chat_logs WHERE id = ?', [
      logId,
    ]);
    if (rows.length === 0) {
      throw new AppError('Không tìm thấy nhật ký tương tác AI.', 404, 'LOG_NOT_FOUND');
    }

    if (rows[0].user_id !== req.user.id) {
      throw new AppError('Bạn không có quyền đánh giá lượt hỏi đáp này.', 403, 'FORBIDDEN');
    }

    const rating = req.body.is_helpful ? 1 : 0;
    await pool.execute('UPDATE ai_chat_logs SET is_helpful = ? WHERE id = ?', [rating, logId]);

    await recordAuditLog({
      req,
      action: 'AI_FEEDBACK_RATED',
      category: 'ai',
      targetType: 'ai_chat_log',
      targetId: logId,
      summary: `Đánh giá phản hồi AI #${logId}: ${rating === 1 ? 'Hữu ích' : 'Chưa chính xác'}`,
      details: { log_id: logId, is_helpful: rating },
      statusCode: 200,
    });

    return res.json({
      id: logId,
      is_helpful: rating,
    });
  } catch (err) {
    return next(err);
  }
}
