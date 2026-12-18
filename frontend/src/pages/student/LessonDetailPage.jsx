import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useReducedMotion } from 'framer-motion';
import {
  AlertCircle,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Bot,
  CheckCircle2,
  ClipboardCheck,
  FileCode2,
  Loader2,
  Sparkles,
} from 'lucide-react';
import api from '@/services/api.js';
import { PROGRESS_UPDATED_EVENT } from '@/components/common/AppSidebar.jsx';
import MarkdownRenderer from '@/components/common/MarkdownRenderer.jsx';
import VisualizationPlayer from '@/components/visualization/VisualizationPlayer.jsx';
import LessonAiChat from '@/components/ai/LessonAiChat.jsx';
import LessonCheckpointQuiz from '@/components/lesson/LessonCheckpointQuiz.jsx';
import { TerminalPane } from '@/components/terminal/TerminalPane.jsx';
import { Alert, AlertDescription } from '@/components/ui/alert.jsx';
import { Badge } from '@/components/ui/badge.jsx';
import { Button } from '@/components/ui/button.jsx';
import { Progress } from '@/components/ui/progress.jsx';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet.jsx';
import { Skeleton } from '@/components/ui/skeleton.jsx';

export default function LessonDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const prefersReducedMotion = useReducedMotion();

  const [lesson, setLesson] = useState(null);
  const [checkpointQuestions, setCheckpointQuestions] = useState([]);
  const [passThreshold, setPassThreshold] = useState(100);
  const [chapterProgress, setChapterProgress] = useState(null);
  const [overallProgress, setOverallProgress] = useState(null);
  const [navigation, setNavigation] = useState({ previousLessonId: null, nextLessonId: null });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [completing, setCompleting] = useState(false);
  const [aiSheetOpen, setAiSheetOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    api
      .get(`/lessons/${id}`)
      .then((res) => {
        if (!cancelled) {
          setLesson(res.data.lesson);
          setCheckpointQuestions(res.data.checkpointQuestions || []);
          setPassThreshold(Number(res.data.checkpointPassThreshold || 100));
          setChapterProgress(res.data.chapterProgress || null);
          setOverallProgress(res.data.overallProgress || null);
          setNavigation(res.data.navigation || { previousLessonId: null, nextLessonId: null });
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err.response?.data?.message || 'Không thể tải nội dung bài học.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  const handleDirectComplete = async () => {
    if (!lesson || completing) return;
    setCompleting(true);
    setError('');
    try {
      const res = await api.post(`/lessons/${lesson.id}/complete`);
      setLesson((prev) => (prev ? { ...prev, is_completed: true } : prev));
      if (res.data.chapterProgress) setChapterProgress(res.data.chapterProgress);
      if (res.data.overallProgress) {
        setOverallProgress(res.data.overallProgress);
        window.dispatchEvent(
          new CustomEvent(PROGRESS_UPDATED_EVENT, { detail: res.data.overallProgress })
        );
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Không thể lưu trạng thái hoàn thành.');
    } finally {
      setCompleting(false);
    }
  };

  const handleCheckpointPassed = (data) => {
    setLesson((prev) => (prev ? { ...prev, is_completed: true } : prev));
    if (data.chapterProgress) setChapterProgress(data.chapterProgress);
    if (data.overallProgress) {
      setOverallProgress(data.overallProgress);
      window.dispatchEvent(
        new CustomEvent(PROGRESS_UPDATED_EVENT, { detail: data.overallProgress })
      );
    }
  };

  const scrollToCheckpoint = () => {
    const el = document.getElementById('lesson-checkpoint');
    if (el) {
      el.scrollIntoView({ behavior: prefersReducedMotion ? 'auto' : 'smooth', block: 'start' });
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col gap-5">
        <Skeleton className="h-9 w-80 max-w-full" />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_390px]">
          <TerminalPane moduleCode="BÀI HỌC" title="Đang tải nội dung…" icon={FileCode2}>
            <div className="flex flex-col gap-3">
              <Skeleton className="h-6 w-2/3" />
              <Skeleton className="h-32 w-full" />
              <Skeleton className="h-44 w-full" />
            </div>
          </TerminalPane>
          <TerminalPane
            moduleCode="TRỢ LÝ AI"
            title="Hỏi đáp bài học"
            icon={Sparkles}
            accent="teal"
            className="hidden lg:block"
          >
            <Skeleton className="h-64 w-full" />
          </TerminalPane>
        </div>
      </div>
    );
  }

  if (error && !lesson) {
    return (
      <TerminalPane moduleCode="LỖI" title="Không tìm thấy bài học" icon={AlertCircle}>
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

  const paddedLessonId = String(lesson.id).padStart(2, '0');
  const hasCheckpoint = checkpointQuestions.length > 0;

  return (
    <div className="flex flex-col gap-6 pb-20 xl:pb-0">
      {/* Top Instrument Navigation & Actions */}
      <div className="flex flex-col gap-3 border-b border-border pb-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <nav
            aria-label="Đường dẫn bài học"
            className="inline-flex flex-wrap items-center gap-2 rounded-md border border-border bg-surface-recessed px-3 py-1 font-mono text-xs text-muted-foreground"
          >
            <Link to="/chapters" className="font-semibold text-accent-teal hover:underline">
              Giáo trình
            </Link>
            <span aria-hidden="true">/</span>
            <span className="max-w-64 truncate sm:max-w-md">{lesson.chapter_title}</span>
          </nav>

          <div className="flex flex-wrap items-center gap-2.5">
            {lesson.is_completed ? (
              <Badge variant="success" className="min-h-9 px-3 text-xs">
                <CheckCircle2 aria-hidden="true" />
                Đã hoàn thành bài học
              </Badge>
            ) : hasCheckpoint ? (
              <Button type="button" onClick={scrollToCheckpoint}>
                <ClipboardCheck data-icon="inline-start" aria-hidden="true" />
                Làm kiểm tra hoàn thành ({checkpointQuestions.length} câu)
                <ArrowDown data-icon="inline-end" aria-hidden="true" />
              </Button>
            ) : (
              <Button type="button" onClick={handleDirectComplete} disabled={completing}>
                {completing ? (
                  <>
                    <Loader2 className="animate-spin" data-icon="inline-start" aria-hidden="true" />
                    Đang lưu…
                  </>
                ) : (
                  <>
                    <CheckCircle2 data-icon="inline-start" aria-hidden="true" />
                    Đánh dấu hoàn thành
                  </>
                )}
              </Button>
            )}

            <Button asChild variant="outline">
              <Link to={`/quiz/${lesson.chapter_id}`}>
                <ClipboardCheck data-icon="inline-start" aria-hidden="true" />
                Làm Quiz Chương
              </Link>
            </Button>
          </div>
        </div>

        <h1 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          {lesson.title}
        </h1>

        {overallProgress && (
          <div className="flex flex-wrap items-center gap-4 rounded-xl border border-border bg-surface-recessed px-3.5 py-2.5 font-mono text-xs">
            {chapterProgress && (
              <span className="text-muted-foreground tabular-nums">
                CHƯƠNG:{' '}
                <strong className="text-foreground">
                  {chapterProgress.completedLessons}/{chapterProgress.totalLessons} bài
                </strong>{' '}
                ({Math.round(chapterProgress.completionRate)}%)
              </span>
            )}
            <div className="flex min-w-48 flex-1 items-center gap-3">
              <span className="shrink-0 text-muted-foreground tabular-nums">
                KHÓA HỌC:{' '}
                <strong className="text-accent-teal">
                  {overallProgress.completedLessons}/{overallProgress.totalLessons}
                </strong>{' '}
                ({Math.round(overallProgress.completionRate)}%)
              </span>
              <Progress
                value={overallProgress.completionRate}
                segments={18}
                className="h-2 max-w-52 flex-1"
                label="Tiến độ toàn khóa học"
              />
            </div>
          </div>
        )}
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertCircle aria-hidden="true" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_340px] 2xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="flex min-w-0 flex-col gap-6">
          {/* Calm High-Contrast Pure Theory Reading Surface */}
          <TerminalPane
            moduleCode={`BÀI ${paddedLessonId}`}
            title="Nội dung lý thuyết"
            icon={FileCode2}
            accent={lesson.is_completed ? 'teal' : 'primary'}
            bodyClassName="bg-surface-chassis p-5 sm:p-7"
          >
            <MarkdownRenderer content={lesson.content_md} />

            {lesson.visualization_type && lesson.visualization_data && (
              <div className="mt-8">
                <VisualizationPlayer
                  type={lesson.visualization_type}
                  data={lesson.visualization_data}
                />
              </div>
            )}

            <div className="mt-9 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
              <Button
                type="button"
                variant="outline"
                disabled={!navigation.previousLessonId}
                onClick={() => navigate(`/lessons/${navigation.previousLessonId}`)}
              >
                <ArrowLeft data-icon="inline-start" aria-hidden="true" />
                Bài trước
              </Button>

              <Button asChild variant="ghost" size="sm">
                <Link to="/chapters">
                  <BookOpen data-icon="inline-start" aria-hidden="true" />
                  Về giáo trình
                </Link>
              </Button>

              <Button
                type="button"
                disabled={!navigation.nextLessonId}
                onClick={() => navigate(`/lessons/${navigation.nextLessonId}`)}
              >
                Bài tiếp theo
                <ArrowRight data-icon="inline-end" aria-hidden="true" />
              </Button>
            </div>
          </TerminalPane>

          {/* End-of-lesson Checkpoint Quiz (gates lesson completion) */}
          {hasCheckpoint && (
            <LessonCheckpointQuiz
              lessonId={lesson.id}
              questions={checkpointQuestions}
              isCompleted={lesson.is_completed}
              passThreshold={passThreshold}
              nextLessonId={navigation.nextLessonId}
              onCompleted={handleCheckpointPassed}
            />
          )}
        </div>

        {/* Desktop Sticky AI Tutor */}
        <aside className="hidden xl:sticky xl:top-20 xl:block">
          <TerminalPane
            moduleCode="TRỢ LÝ AI"
            title="Hỏi đáp theo bài học"
            icon={Sparkles}
            accent="teal"
          >
            <LessonAiChat
              contextType="lesson"
              referenceId={lesson.id}
              title="Trợ lý Học tập AI"
              hideHeader
              messagesMaxHeightClass="max-h-[460px]"
            />
            <div className="mt-3 border-t border-border pt-3">
              <Link
                to={`/ai-tutor?chapterId=${lesson.chapter_id}&lessonId=${lesson.id}&mode=exercise`}
                className="inline-flex w-full items-center justify-between rounded-lg border border-accent-teal/35 bg-accent-teal/10 px-3 py-2 text-xs font-semibold text-accent-teal transition-colors hover:bg-accent-teal/20"
              >
                <span className="inline-flex items-center gap-1.5">
                  <Bot className="size-3.5" aria-hidden="true" />
                  Làm bài tập cùng Gia sư AI về bài này
                </span>
                <ArrowRight className="size-3.5" aria-hidden="true" />
              </Link>
            </div>
          </TerminalPane>
        </aside>
      </div>

      {/* Mobile Tactile AI Keycap Trigger */}
      <div className="fixed right-4 bottom-5 z-30 xl:hidden">
        <Sheet open={aiSheetOpen} onOpenChange={setAiSheetOpen}>
          <SheetTrigger asChild>
            <Button
              size="lg"
              className="px-4"
              aria-label="Mở Trợ lý AI hỏi đáp bài học"
            >
              <Sparkles data-icon="inline-start" aria-hidden="true" />
              Hỏi AI bài này
            </Button>
          </SheetTrigger>
          <SheetContent side="bottom" className="h-[82dvh] px-4 pb-5">
            <SheetHeader className="px-0">
              <SheetTitle>Trợ lý Học tập AI</SheetTitle>
              <SheetDescription>
                Đặt câu hỏi bám sát nội dung bài &ldquo;{lesson.title}&rdquo;.
              </SheetDescription>
            </SheetHeader>
            <div className="mt-3 flex min-h-0 flex-1 flex-col overflow-hidden">
              <LessonAiChat
                contextType="lesson"
                referenceId={lesson.id}
                title="Phiên hỏi đáp bài học"
                hideHeader
                className="min-h-0 flex-1"
                messagesMaxHeightClass="flex-1 min-h-0"
              />
            </div>
          </SheetContent>
        </Sheet>
      </div>
    </div>
  );
}
