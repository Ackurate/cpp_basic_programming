/**
 * Builds Lesson-Scoped Context Injection chat messages for NVIDIA NIM (`openai` SDK).
 * Ensures the AI model stays strictly grounded in the provided lesson Markdown or quiz item.
 */
export function buildLessonScopedMessages({
  contextType,
  contextRecord,
  userPrompt,
  selectedOption = null,
}) {
  const prompt = typeof userPrompt === 'string' ? userPrompt.trim() : '';
  if (!prompt) {
    throw new Error('Nội dung câu hỏi gửi cho trợ lý AI không được để trống.');
  }

  if (contextType === 'lesson') {
    const title = typeof contextRecord?.title === 'string' ? contextRecord.title.trim() : '';
    const contentMd =
      typeof contextRecord?.content_md === 'string' ? contextRecord.content_md.trim() : '';

    if (!contentMd) {
      throw new Error('Không thể gọi Trợ lý AI vì nội dung bài học đang trống.');
    }

    const systemContent = [
      'Bạn là Trợ lý Học tập AI chuyên hỗ trợ lý thuyết lập trình C++ căn bản bằng tiếng Việt.',
      'QUY TẮC BẮT BUỘC:',
      '1. Chỉ trả lời dựa trên ngữ cảnh bài học được cung cấp bên dưới và kiến thức C++ căn bản liên quan trực tiếp.',
      '2. Không bịa đặt thông tin ngoài giáo trình; nếu câu hỏi nằm ngoài phạm vi bài học hoặc ngoài C++ căn bản, hãy lịch sự chuyển hướng học viên quay lại nội dung bài học.',
      '3. Không gợi ý chạy trình biên dịch trực tuyến trên hệ thống này; tập trung giải thích logic, cú pháp, từng bước thực thi lý thuyết. Ưu tiên dùng code inline thay vì ký hiệu `$...$`.',
      '',
      `=== BÀI HỌC HIỆN TẠI: ${title || 'Lý thuyết C++'} ===`,
      contentMd,
    ].join('\n');

    return [
      { role: 'system', content: systemContent },
      { role: 'user', content: prompt },
    ];
  }

  if (contextType === 'quiz') {
    const qText =
      typeof contextRecord?.question_text === 'string' ? contextRecord.question_text.trim() : '';
    const optA = contextRecord?.option_a ?? '';
    const optB = contextRecord?.option_b ?? '';
    const optC = contextRecord?.option_c ?? '';
    const optD = contextRecord?.option_d ?? '';
    const correctOption = contextRecord?.correct_option ?? '';
    const explanation = contextRecord?.explanation ?? '';

    if (!qText || !correctOption) {
      throw new Error('Không thể gọi Trợ lý AI vì dữ liệu câu hỏi trắc nghiệm không đầy đủ.');
    }

    const studentChoiceLine = selectedOption
      ? `Học viên đã chọn đáp án: ${selectedOption}`
      : 'Học viên đã bỏ trống câu này.';

    const systemContent = [
      'Bạn là Trợ lý Học tập AI chuyên giải thích câu hỏi trắc nghiệm và đọc hiểu code C++ căn bản bằng tiếng Việt.',
      'QUY TẮC BẮT BUỘC:',
      '1. Giải thích rõ ràng vì sao đáp án đúng lại chính xác và vì sao lựa chọn của học viên đúng hoặc sai dựa trên ngữ cảnh câu hỏi dưới đây.',
      '2. Chỉ bám sát kiến thức C++ căn bản liên quan trực tiếp tới câu hỏi. Ưu tiên dùng code inline (ví dụ `5 * 2 = 10`) thay vì ký hiệu `$...$`.',
      '',
      '=== CÂU HỎI TRẮC NGHIỆM ===',
      qText,
      `A. ${optA}`,
      `B. ${optB}`,
      `C. ${optC}`,
      `D. ${optD}`,
      `Đáp án đúng: ${correctOption}`,
      `Lời giải chuẩn: ${explanation}`,
      studentChoiceLine,
    ].join('\n');

    return [
      { role: 'system', content: systemContent },
      { role: 'user', content: prompt },
    ];
  }

  throw new Error(`context_type không hợp lệ: ${contextType}`);
}
