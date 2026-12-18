import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  Loader2,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import api from '@/services/api.js';
import { cn } from '@/lib/utils';
import MarkdownRenderer from '@/components/common/MarkdownRenderer.jsx';
import { TerminalPane } from '@/components/terminal/TerminalPane.jsx';
import { Alert, AlertDescription } from '@/components/ui/alert.jsx';
import { Badge } from '@/components/ui/badge.jsx';
import { Button } from '@/components/ui/button.jsx';

export default function LessonCheckpointQuiz({
  lessonId,
  questions = [],
  isCompleted = false,
  passThreshold = 100,
  nextLessonId = null,
  onCompleted,
}) {
  const navigate = useNavigate();
  const [answers, setAnswers] = useState({});
  const [result, setResult] = useState(null);
  const [retakeMode, setRetakeMode] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setAnswers({});
    setResult(null);
    setRetakeMode(false);
    setError('');
  }, [lessonId]);

  const answeredCount = useMemo(
    () => questions.filter((q) => Boolean(answers[q.id])).length,
    [questions, answers]
  );

  if (!questions || questions.length === 0) {
    return null;
  }

  const handleSelect = (questionId, key) => {
    setAnswers((prev) => ({ ...prev, [questionId]: key }));
    setError('');
  };

  const handleSubmit = async () => {
    if (answeredCount < questions.length) {
      setError('Vui lòng chọn đáp án cho tất cả câu hỏi trước khi kiểm tra.');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      const payload = {
        answers: questions.map((q) => ({
          questionId: q.id,
          selectedOption: answers[q.id] || null,
        })),
      };
      const res = await api.post(`/lessons/${lessonId}/checkpoint/submit`, payload);
      setResult(res.data);
      setRetakeMode(false);
      if (res.data.passed && onCompleted) {
        onCompleted(res.data);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể chấm điểm bài kiểm tra.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRetryWrong = () => {
    if (result?.review) {
      const nextAnswers = {};
      for (const item of result.review) {
        if (item.is_correct && item.selected_option) {
          nextAnswers[item.question_id] = item.selected_option;
        }
      }
      setAnswers(nextAnswers);
    } else {
      setAnswers({});
    }
    setResult(null);
    setRetakeMode(true);
    setError('');
  };

  const handleStartFreshRetake = () => {
    setAnswers({});
    setResult(null);
    setRetakeMode(true);
    setError('');
  };

  // Already completed state before starting optional retake
  if (isCompleted && !result && !retakeMode) {
    return (
      <div id="lesson-checkpoint" className="scroll-mt-20">
        <TerminalPane
          moduleCode="KIỂM TRA"
          title="Kiểm tra kiến thức cuối bài"
          icon={ClipboardCheck}
          accent="teal"
          scanOnMount={false}
          status={<Badge variant="success">Đã vượt qua ({questions.length}/{questions.length})</Badge>}
        >
          <div className="flex flex-col gap-4">
            <Alert variant="success">
              <CheckCircle2 aria-hidden="true" />
              <AlertDescription>
                Bạn đã hoàn thành bài kiểm tra và bài học này đã được ghi nhận vào tiến độ học tập.
              </AlertDescription>
            </Alert>

            <div className="flex flex-wrap items-center gap-2.5">
              <Button type="button" variant="outline" size="sm" onClick={handleStartFreshRetake}>
                <RotateCcw data-icon="inline-start" aria-hidden="true" />
                Làm lại để ôn tập
              </Button>
              {nextLessonId && (
                <Button
                  type="button"
                  size="sm"
                  onClick={() => navigate(`/lessons/${nextLessonId}`)}
                >
                  Học bài tiếp theo
                  <ArrowRight data-icon="inline-end" aria-hidden="true" />
                </Button>
              )}
            </div>
          </div>
        </TerminalPane>
      </div>
    );
  }

  // Review state after submitting checkpoint
  if (result) {
    const passed = Boolean(result.passed);
    return (
      <div id="lesson-checkpoint" className="scroll-mt-20">
        <TerminalPane
          moduleCode="KẾT QUẢ"
          title="Kết quả kiểm tra cuối bài"
          icon={ClipboardCheck}
          accent={passed ? 'teal' : 'primary'}
          scanOnMount={false}
          status={
            <Badge variant={passed ? 'success' : 'warning'} className="tabular-nums">
              {result.correct_count}/{result.total_questions} câu đúng ({Number(result.score).toFixed(1)}/10)
            </Badge>
          }
        >
          <div className="flex flex-col gap-5">
            {passed ? (
              <Alert variant="success">
                <CheckCircle2 aria-hidden="true" />
                <AlertDescription>
                  Chúc mừng! Bạn đã trả lời đúng toàn bộ {result.total_questions}/{result.total_questions} câu hỏi. Bài học đã được tự động đánh dấu hoàn thành và cập nhật vào tiến độ khóa học.
                </AlertDescription>
              </Alert>
            ) : (
              <Alert variant="warning">
                <AlertCircle aria-hidden="true" />
                <AlertDescription>
                  Bạn đạt {result.correct_count}/{result.total_questions} câu đúng. Cần đạt {passThreshold}% để hoàn thành bài học — hãy xem lại phần lý thuyết đối với các câu chưa đúng rồi thử lại (đáp án đúng của câu sai được ẩn để giúp bạn tự kiểm chứng kiến thức).
                </AlertDescription>
              </Alert>
            )}

            <div className="flex flex-col gap-4">
              {(result.review || []).map((item, idx) => {
                const options = [
                  { key: 'A', text: item.option_a },
                  { key: 'B', text: item.option_b },
                  { key: 'C', text: item.option_c },
                  { key: 'D', text: item.option_d },
                ];

                return (
                  <div
                    key={item.question_id}
                    className={cn(
                      'flex flex-col gap-3 rounded-xl border p-4',
                      item.is_correct
                        ? 'border-success/45 bg-[#091813]'
                        : 'border-destructive/45 bg-[#1b0f13]'
                    )}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-xs font-semibold text-foreground">
                        CÂU {idx + 1}
                      </span>
                      <Badge variant={item.is_correct ? 'success' : 'destructive'}>
                        {item.is_correct ? (
                          <>
                            <CheckCircle2 aria-hidden="true" />
                            Chính xác (Chọn {item.selected_option})
                          </>
                        ) : (
                          <>
                            <XCircle aria-hidden="true" />
                            Chưa đúng (Chọn {item.selected_option || '—'})
                          </>
                        )}
                      </Badge>
                    </div>

                    <MarkdownRenderer content={item.question_text} />

                    <div className="grid grid-cols-1 gap-2">
                      {options.map((opt) => {
                        const isSelected = opt.key === item.selected_option;
                        const isKnownCorrect = item.correct_option && opt.key === item.correct_option;
                        return (
                          <div
                            key={opt.key}
                            className={cn(
                              'flex items-start gap-2.5 rounded-lg border px-3 py-2 text-sm',
                              isKnownCorrect
                                ? 'border-success/55 bg-success/12 text-foreground'
                                : isSelected && !item.is_correct
                                  ? 'border-destructive/55 bg-destructive/12 text-foreground'
                                  : 'border-border bg-surface-recessed text-muted-foreground'
                            )}
                          >
                            <span
                              className={cn(
                                'flex size-6 shrink-0 items-center justify-center rounded border font-display text-xs font-bold',
                                isKnownCorrect
                                  ? 'border-success bg-success text-background'
                                  : isSelected && !item.is_correct
                                    ? 'border-destructive bg-destructive text-background'
                                    : 'border-border-bright bg-card text-muted-foreground'
                              )}
                            >
                              {opt.key}
                            </span>
                            <div className="min-w-0 flex-1 pt-0.5">
                              <MarkdownRenderer content={opt.text} />
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {item.explanation ? (
                      <Alert variant="info">
                        <AlertDescription>
                          <div className="mb-1 font-display font-bold text-accent-teal">
                            Giải thích:
                          </div>
                          <MarkdownRenderer content={item.explanation} />
                        </AlertDescription>
                      </Alert>
                    ) : (
                      <p className="font-mono text-xs text-muted-foreground">
                        Gợi ý: Đọc lại phần lý thuyết liên quan phía trên rồi nhấn &ldquo;Làm lại&rdquo; để chọn đáp án khác.
                      </p>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
              {passed ? (
                <>
                  <Button type="button" variant="outline" size="sm" onClick={handleStartFreshRetake}>
                    <RotateCcw data-icon="inline-start" aria-hidden="true" />
                    Làm lại để ôn tập
                  </Button>
                  {nextLessonId && (
                    <Button type="button" onClick={() => navigate(`/lessons/${nextLessonId}`)}>
                      Bài tiếp theo
                      <ArrowRight data-icon="inline-end" aria-hidden="true" />
                    </Button>
                  )}
                </>
              ) : (
                <Button type="button" onClick={handleRetryWrong}>
                  <RotateCcw data-icon="inline-start" aria-hidden="true" />
                  Làm lại bài kiểm tra
                </Button>
              )}
            </div>
          </div>
        </TerminalPane>
      </div>
    );
  }

  // Interactive Quiz Taking State
  return (
    <div id="lesson-checkpoint" className="scroll-mt-20">
      <TerminalPane
        moduleCode="KIỂM TRA"
        title="Trả lời đúng để hoàn thành bài học"
        icon={ClipboardCheck}
        accent="primary"
        scanOnMount={false}
        status={
          <Badge variant="outline" className="tabular-nums">
            Đã chọn {answeredCount}/{questions.length} câu
          </Badge>
        }
      >
        <div className="flex flex-col gap-5">
          <p className="text-sm text-muted-foreground">
            Hoàn thành {questions.length} câu hỏi kiểm tra nhanh bên dưới (yêu cầu đúng{' '}
            <strong className="text-foreground">{passThreshold}%</strong>) để hệ thống ghi nhận bài học này vào tiến độ của bạn.
          </p>

          {error && (
            <Alert variant="destructive">
              <AlertCircle aria-hidden="true" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          <div className="flex flex-col gap-4">
            {questions.map((q, idx) => {
              const options = [
                { key: 'A', text: q.option_a },
                { key: 'B', text: q.option_b },
                { key: 'C', text: q.option_c },
                { key: 'D', text: q.option_d },
              ];
              const selected = answers[q.id];

              return (
                <div
                  key={q.id}
                  className="flex flex-col gap-3 rounded-xl border border-border bg-surface-recessed p-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold text-primary">
                      CÂU {idx + 1} / {questions.length}
                    </span>
                    {selected && (
                      <Badge variant="teal" className="font-mono">
                        Đã chọn {selected}
                      </Badge>
                    )}
                  </div>

                  <MarkdownRenderer content={q.question_text} />

                  <div
                    className="grid grid-cols-1 gap-2"
                    role="radiogroup"
                    aria-label={`Câu kiểm tra ${idx + 1}`}
                  >
                    {options.map((opt) => {
                      const isSelected = selected === opt.key;
                      return (
                        <label
                          key={opt.key}
                          className={cn(
                            'group relative flex min-h-12 cursor-pointer items-start gap-3 rounded-lg border px-3 py-2.5 text-sm transition-[border-color,background-color] duration-150 focus-within:ring-2 focus-within:ring-ring',
                            isSelected
                              ? 'border-primary bg-[#1b130e] text-foreground'
                              : 'border-border bg-card text-foreground hover:border-border-bright'
                          )}
                        >
                          <input
                            type="radio"
                            name={`checkpoint-q-${q.id}`}
                            value={opt.key}
                            checked={isSelected}
                            onChange={() => handleSelect(q.id, opt.key)}
                            className="sr-only"
                          />
                          <span
                            aria-hidden="true"
                            className={cn(
                              'flex size-7 shrink-0 items-center justify-center rounded-md border font-display text-xs font-bold transition-colors',
                              isSelected
                                ? 'border-primary bg-primary text-primary-foreground'
                                : 'border-border-bright bg-surface-recessed text-primary group-hover:border-primary/60'
                            )}
                          >
                            {opt.key}
                          </span>
                          <div className="min-w-0 flex-1 pt-0.5">
                            <MarkdownRenderer content={opt.text} />
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
            <span className="font-mono text-xs text-muted-foreground tabular-nums">
              Cần đúng {questions.length}/{questions.length} câu ({passThreshold}%) • Không giới hạn số lần làm lại
            </span>
            <Button
              type="button"
              onClick={handleSubmit}
              disabled={submitting || answeredCount < questions.length}
            >
              {submitting ? (
                <>
                  <Loader2 className="animate-spin" data-icon="inline-start" aria-hidden="true" />
                  Đang kiểm tra…
                </>
              ) : (
                <>
                  <ClipboardCheck data-icon="inline-start" aria-hidden="true" />
                  Kiểm tra &amp; Hoàn thành bài học
                </>
              )}
            </Button>
          </div>
        </div>
      </TerminalPane>
    </div>
  );
}
