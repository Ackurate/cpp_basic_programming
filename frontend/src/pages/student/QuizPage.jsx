import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  ClipboardCheck,
  Loader2,
  RotateCcw,
  Sparkles,
  XCircle,
} from 'lucide-react';
import api from '@/services/api.js';
import { cn, formatDateTimeVi } from '@/lib/utils';
import MarkdownRenderer from '@/components/common/MarkdownRenderer.jsx';
import LessonAiChat from '@/components/ai/LessonAiChat.jsx';
import { TerminalPane } from '@/components/terminal/TerminalPane.jsx';
import { Alert, AlertDescription } from '@/components/ui/alert.jsx';
import { Badge } from '@/components/ui/badge.jsx';
import { Button } from '@/components/ui/button.jsx';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog.jsx';
import { Empty } from '@/components/ui/empty.jsx';
import { Progress } from '@/components/ui/progress.jsx';
import { Skeleton } from '@/components/ui/skeleton.jsx';

const DIFFICULTY_LABEL = {
  easy: 'Dễ',
  medium: 'Trung bình',
  hard: 'Khó',
};

export default function QuizPage() {
  const { chapterId, resultId } = useParams();
  const navigate = useNavigate();
  const prefersReducedMotion = useReducedMotion();
  const isSavedResultMode = Boolean(resultId);

  const [chapter, setChapter] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [answers, setAnswers] = useState({});
  const [result, setResult] = useState(null);
  const [review, setReview] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [confirmUnansweredCount, setConfirmUnansweredCount] = useState(null);
  const [activeAiQuestionId, setActiveAiQuestionId] = useState(null);
  const [retryNonce, setRetryNonce] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    setResult(null);
    setReview([]);
    setAnswers({});
    setConfirmUnansweredCount(null);
    setActiveAiQuestionId(null);

    if (isSavedResultMode) {
      api
        .get(`/quizzes/results/${resultId}`)
        .then((res) => {
          if (!cancelled) {
            setChapter(res.data.chapter);
            setResult(res.data.result);
            setReview(res.data.review || []);
          }
        })
        .catch((err) => {
          if (!cancelled) {
            setError(err.response?.data?.message || 'Không thể tải kết quả bài kiểm tra.');
          }
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    } else {
      api
        .get(`/quizzes/${chapterId}`)
        .then((res) => {
          if (!cancelled) {
            setChapter(res.data.chapter);
            setQuestions(res.data.questions || []);
          }
        })
        .catch((err) => {
          if (!cancelled) {
            setError(err.response?.data?.message || 'Không thể tải đề kiểm tra chương.');
          }
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }

    return () => {
      cancelled = true;
    };
  }, [chapterId, resultId, isSavedResultMode, retryNonce]);

  const answeredCount = useMemo(
    () => Object.values(answers).filter((val) => Boolean(val)).length,
    [answers]
  );

  const handleSelectOption = (questionId, optionKey) => {
    setAnswers((prev) => ({ ...prev, [questionId]: optionKey }));
  };

  const handleRetryQuiz = () => {
    if (isSavedResultMode) {
      navigate(`/quiz/${result.chapter_id}`);
      return;
    }
    setResult(null);
    setReview([]);
    setAnswers({});
    setConfirmUnansweredCount(null);
    setActiveAiQuestionId(null);
    setError('');
    setRetryNonce((n) => n + 1);
  };

  const performSubmit = async () => {
    setConfirmUnansweredCount(null);
    setSubmitting(true);
    setError('');
    try {
      const payload = {
        answers: questions.map((q) => ({
          questionId: q.id,
          selectedOption: answers[q.id] || null,
        })),
      };
      const res = await api.post(`/quizzes/${chapterId}/submit`, payload);
      setResult(res.data.result);
      setReview(res.data.review || []);
      window.scrollTo({ top: 0, behavior: prefersReducedMotion ? 'auto' : 'smooth' });
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể nộp bài kiểm tra.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRequestSubmit = () => {
    const unanswered = questions.length - answeredCount;
    if (unanswered > 0) {
      setConfirmUnansweredCount(unanswered);
      return;
    }
    performSubmit();
  };

  if (loading) {
    return (
      <div className="flex flex-col gap-4">
        <Skeleton className="h-9 w-80 max-w-full" />
        <Skeleton className="h-44 w-full rounded-xl" />
        <Skeleton className="h-44 w-full rounded-xl" />
      </div>
    );
  }

  if (error && !chapter) {
    return (
      <TerminalPane moduleCode="LỖI" title="Không tải được bài kiểm tra" icon={AlertCircle}>
        <div className="flex flex-col items-start gap-4">
          <Alert variant="destructive">
            <AlertCircle aria-hidden="true" />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
          <Button asChild variant="outline">
            <Link to="/chapters">
              <ArrowLeft data-icon="inline-start" aria-hidden="true" />
              Quay lại danh sách chương
            </Link>
          </Button>
        </div>
      </TerminalPane>
    );
  }

  // Review Mode
  if (result) {
    const numericScore = Number(result.score);
    const scorePct = Math.round(numericScore * 10);

    return (
      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-3 border-b border-border pb-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <nav
              aria-label="Đường dẫn kết quả"
              className="inline-flex items-center gap-2 rounded-md border border-border bg-surface-recessed px-3 py-1 font-mono text-xs text-muted-foreground"
            >
              <Link to="/dashboard" className="font-semibold text-accent-teal hover:underline">
                Bảng điều khiển
              </Link>
              <span aria-hidden="true">/</span>
              <Link to="/chapters" className="font-semibold text-accent-teal hover:underline">
                Giáo trình
              </Link>
            </nav>

            <div className="flex flex-wrap items-center gap-2.5">
              <Button type="button" onClick={handleRetryQuiz}>
                <RotateCcw data-icon="inline-start" aria-hidden="true" />
                Làm lại bài kiểm tra
              </Button>
              <Button asChild variant="outline">
                <Link to="/dashboard">Về bảng điều khiển</Link>
              </Button>
            </div>
          </div>

          <h1 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Kết quả bài kiểm tra — {chapter?.title}
          </h1>
        </div>

        <TerminalPane
          moduleCode="KẾT QUẢ"
          title="Tổng kết điểm số"
          icon={ClipboardCheck}
          accent={numericScore >= 7 ? 'teal' : 'primary'}
          bodyClassName="p-0"
        >
          <div className="grid grid-cols-1 divide-y divide-border md:grid-cols-3 md:divide-x md:divide-y-0">
            <div className="scope-well flex flex-col gap-2.5 p-5">
              <div className="font-mono text-xs text-muted-foreground">ĐIỂM SỐ (THANG 10)</div>
              <div
                className={cn(
                  'font-display text-4xl font-bold tabular-nums',
                  numericScore >= 7 ? 'text-success' : 'text-warning'
                )}
              >
                {numericScore.toFixed(2)} / 10
              </div>
              <Progress
                value={scorePct}
                segments={20}
                indicatorClassName={numericScore >= 7 ? 'bg-success' : 'bg-warning'}
                label="Thang điểm bài kiểm tra"
              />
            </div>

            <div className="flex flex-col justify-center gap-1.5 p-5">
              <div className="font-mono text-xs text-muted-foreground">SỐ CÂU CHÍNH XÁC</div>
              <div className="font-display text-3xl font-bold text-foreground tabular-nums">
                {result.correct_count} / {result.total_questions}
              </div>
              <div className="text-xs text-muted-foreground">
                {numericScore >= 7 ? 'Đạt chuẩn nắm vững lý thuyết chương' : 'Nên ôn lại các câu sai cùng AI'}
              </div>
            </div>

            <div className="flex flex-col justify-center gap-1.5 p-5">
              <div className="font-mono text-xs text-muted-foreground">THỜI GIAN NỘP BÀI</div>
              <div className="font-mono text-base font-semibold text-foreground tabular-nums">
                {formatDateTimeVi(result.submitted_at)}
              </div>
            </div>
          </div>
        </TerminalPane>

        <div className="flex flex-col gap-4">
          {review.map((item, idx) => {
            const options = [
              { key: 'A', text: item.option_a },
              { key: 'B', text: item.option_b },
              { key: 'C', text: item.option_c },
              { key: 'D', text: item.option_d },
            ];
            const isAiOpen = activeAiQuestionId === item.question_id;
            const qPad = String(idx + 1).padStart(2, '0');

            return (
              <TerminalPane
                key={item.question_id}
                moduleCode={`CÂU ${qPad}`}
                title="Xem lại đáp án"
                accent={item.is_correct ? 'teal' : 'primary'}
                scanOnMount={false}
                status={
                  <Badge variant="outline">
                    {DIFFICULTY_LABEL[item.difficulty] || item.difficulty}
                  </Badge>
                }
                actions={
                  <Badge variant={item.is_correct ? 'success' : 'destructive'}>
                    {item.is_correct ? (
                      <>
                        <CheckCircle2 aria-hidden="true" />
                        Chính xác
                      </>
                    ) : item.selected_option ? (
                      <>
                        <XCircle aria-hidden="true" />
                        Sai (Chọn {item.selected_option} • Đúng {item.correct_option})
                      </>
                    ) : (
                      <>
                        <XCircle aria-hidden="true" />
                        Bỏ trống (Đúng {item.correct_option})
                      </>
                    )}
                  </Badge>
                }
              >
                <div className="flex flex-col gap-4">
                  <MarkdownRenderer content={item.question_text} />

                  <div className="grid grid-cols-1 gap-2.5">
                    {options.map((opt) => {
                      const isCorrect = opt.key === item.correct_option;
                      const isSelected = opt.key === item.selected_option;
                      return (
                        <div
                          key={opt.key}
                          className={cn(
                            'flex items-start gap-3 rounded-xl border px-3.5 py-3 text-sm',
                            isCorrect
                              ? 'border-success/55 bg-[#0b1f19] text-foreground'
                              : isSelected
                                ? 'border-destructive/55 bg-[#201015] text-foreground'
                                : 'border-border bg-surface-recessed text-muted-foreground'
                          )}
                        >
                          <span
                            className={cn(
                              'flex size-7 shrink-0 items-center justify-center rounded-md border font-display text-xs font-bold',
                              isCorrect
                                ? 'border-success bg-success text-background'
                                : isSelected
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

                  <Alert variant="info">
                    <AlertDescription>
                      <div className="mb-1 font-display font-bold text-accent-teal">
                        Lời giải chi tiết:
                      </div>
                      <MarkdownRenderer content={item.explanation} />
                    </AlertDescription>
                  </Alert>

                  <div className="flex flex-col gap-3">
                    <div>
                      <Button
                        type="button"
                        variant={isAiOpen ? 'teal' : 'outline'}
                        size="sm"
                        aria-expanded={isAiOpen}
                        onClick={() =>
                          setActiveAiQuestionId(isAiOpen ? null : item.question_id)
                        }
                      >
                        <Sparkles data-icon="inline-start" aria-hidden="true" />
                        {isAiOpen ? 'Đóng khung hỏi AI' : 'Hỏi AI giải thích câu này'}
                      </Button>
                    </div>

                    <AnimatePresence initial={false}>
                      {isAiOpen && (
                        <motion.div
                          initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
                          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                          className="rounded-xl border border-border-bright bg-surface-chassis p-4"
                        >
                          <LessonAiChat
                            contextType="quiz"
                            referenceId={item.question_id}
                            selectedOption={item.selected_option}
                            defaultPrompt={
                              item.is_correct
                                ? 'Giải thích rõ hơn bản chất lý thuyết của đáp án đúng trong câu này giúp em.'
                                : `Em đã chọn đáp án ${item.selected_option || '(bỏ trống)'}, hãy giải thích vì sao đáp án đúng là ${item.correct_option}.`
                            }
                            title={`Trợ lý AI giải thích Câu ${idx + 1}`}
                          />
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </div>
              </TerminalPane>
            );
          })}
        </div>
      </div>
    );
  }

  // Quiz Taking Mode
  const progressPct =
    questions.length > 0 ? Math.round((answeredCount / questions.length) * 100) : 0;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3 border-b border-border pb-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <nav
            aria-label="Đường dẫn làm bài"
            className="inline-flex items-center gap-2 rounded-md border border-border bg-surface-recessed px-3 py-1 font-mono text-xs text-muted-foreground"
          >
            <Link to="/chapters" className="font-semibold text-accent-teal hover:underline">
              Giáo trình
            </Link>
            <span aria-hidden="true">/</span>
            <span>Kiểm tra cuối chương</span>
          </nav>

          <Button
            type="button"
            onClick={handleRequestSubmit}
            disabled={submitting || questions.length === 0}
          >
            {submitting ? (
              <>
                <Loader2 className="animate-spin" data-icon="inline-start" aria-hidden="true" />
                Đang chấm điểm…
              </>
            ) : (
              <>
                <ClipboardCheck data-icon="inline-start" aria-hidden="true" />
                Nộp bài kiểm tra
              </>
            )}
          </Button>
        </div>

        <h1 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          {chapter?.title}
        </h1>
      </div>

      {questions.length > 0 && (
        <div className="sticky top-14 z-20 rounded-xl border border-border-bright bg-[#0f1218]/95 px-4 py-3 backdrop-blur-md shadow-lg">
          <div className="mb-2 flex items-center justify-between gap-3 font-mono text-xs">
            <span className="text-muted-foreground tabular-nums">
              TIẾN ĐỘ LÀM BÀI: {answeredCount} / {questions.length} CÂU ĐÃ TRẢ LỜI
            </span>
            <span className="font-bold text-primary tabular-nums">{progressPct}%</span>
          </div>
          <Progress
            value={progressPct}
            segments={Math.min(28, Math.max(10, questions.length))}
            label="Tiến độ trả lời câu hỏi"
          />
        </div>
      )}

      {error && (
        <Alert variant="destructive">
          <AlertCircle aria-hidden="true" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {questions.length === 0 ? (
        <Empty
          icon={ClipboardCheck}
          title="Chưa có câu hỏi"
          description="Chương này hiện chưa có câu hỏi kiểm tra nào."
          action={
            <Button asChild variant="outline" size="sm">
              <Link to="/chapters">Quay lại Giáo trình</Link>
            </Button>
          }
        />
      ) : (
        <div className="flex flex-col gap-4">
          {questions.map((q, idx) => {
            const options = [
              { key: 'A', text: q.option_a },
              { key: 'B', text: q.option_b },
              { key: 'C', text: q.option_c },
              { key: 'D', text: q.option_d },
            ];
            const selected = answers[q.id];
            const qPad = String(idx + 1).padStart(2, '0');

            return (
              <TerminalPane
                key={q.id}
                moduleCode={`CÂU ${qPad}`}
                title={`Câu hỏi ${idx + 1}`}
                accent={selected ? 'teal' : 'primary'}
                scanOnMount={false}
                status={
                  selected ? (
                    <Badge variant="teal" className="font-mono">
                      Đã chọn {selected}
                    </Badge>
                  ) : null
                }
                actions={
                  <Badge variant="outline">
                    {DIFFICULTY_LABEL[q.difficulty] || q.difficulty}
                  </Badge>
                }
              >
                <div className="flex flex-col gap-4">
                  <MarkdownRenderer content={q.question_text} />

                  <div
                    className="grid grid-cols-1 gap-2.5"
                    role="radiogroup"
                    aria-label={`Câu ${idx + 1}`}
                  >
                    {options.map((opt) => {
                      const isSelected = selected === opt.key;
                      return (
                        <label
                          key={opt.key}
                          className={cn(
                            'group relative flex min-h-13 cursor-pointer items-start gap-3.5 rounded-xl border px-3.5 py-3 text-sm transition-[border-color,background-color,transform] duration-150 focus-within:ring-2 focus-within:ring-ring',
                            isSelected
                              ? 'border-primary bg-[#1b130e] text-foreground'
                              : 'border-border bg-surface-recessed text-foreground hover:border-border-bright hover:bg-card'
                          )}
                        >
                          <input
                            type="radio"
                            name={`question-${q.id}`}
                            value={opt.key}
                            checked={isSelected}
                            onChange={() => handleSelectOption(q.id, opt.key)}
                            className="sr-only"
                          />
                          <span
                            className={cn(
                              'flex size-8 shrink-0 items-center justify-center rounded-md border font-display text-sm font-bold transition-colors',
                              isSelected
                                ? 'border-primary bg-primary text-primary-foreground keycap-primary'
                                : 'border-border-bright bg-card text-primary group-hover:border-primary/60 keycap-surface'
                            )}
                            aria-hidden="true"
                          >
                            {opt.key}
                          </span>
                          <div className="min-w-0 flex-1 pt-1">
                            <MarkdownRenderer content={opt.text} />
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </div>
              </TerminalPane>
            );
          })}

          <div className="flex justify-end pt-2">
            <Button
              type="button"
              size="lg"
              onClick={handleRequestSubmit}
              disabled={submitting}
            >
              {submitting ? (
                <>
                  <Loader2 className="animate-spin" data-icon="inline-start" aria-hidden="true" />
                  Đang chấm điểm…
                </>
              ) : (
                <>
                  <ClipboardCheck data-icon="inline-start" aria-hidden="true" />
                  Nộp bài kiểm tra
                </>
              )}
            </Button>
          </div>
        </div>
      )}

      <Dialog
        open={confirmUnansweredCount !== null}
        onOpenChange={(open) => {
          if (!open) setConfirmUnansweredCount(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Xác nhận nộp bài khi còn câu bỏ trống</DialogTitle>
            <DialogDescription>
              Bạn vẫn còn <strong className="text-foreground">{confirmUnansweredCount}</strong> câu hỏi chưa chọn đáp án. Nếu xác nhận nộp bài, các câu bỏ trống sẽ được tính là sai và bạn vẫn xem được đáp án đúng cùng lời giải chi tiết.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setConfirmUnansweredCount(null)}
            >
              Quay lại làm tiếp
            </Button>
            <Button type="button" onClick={performSubmit}>
              Xác nhận nộp bài
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
