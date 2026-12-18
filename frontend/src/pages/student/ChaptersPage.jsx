import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ClipboardCheck,
  Cpu,
  Layers,
} from 'lucide-react';
import api from '@/services/api.js';
import { TerminalPane } from '@/components/terminal/TerminalPane.jsx';
import { Alert, AlertDescription } from '@/components/ui/alert.jsx';
import { Badge } from '@/components/ui/badge.jsx';
import { Button } from '@/components/ui/button.jsx';
import { Progress } from '@/components/ui/progress.jsx';
import { Skeleton } from '@/components/ui/skeleton.jsx';
import { cn } from '@/lib/utils';

export default function ChaptersPage() {
  const prefersReducedMotion = useReducedMotion();
  const [chapters, setChapters] = useState([]);
  const [expanded, setExpanded] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    api
      .get('/chapters')
      .then((res) => {
        if (!cancelled) {
          const list = res.data.chapters || [];
          setChapters(list);
          const initialExpanded = {};
          const firstIncompleteIdx = list.findIndex((ch) =>
            (ch.lessons || []).some((l) => !l.is_completed)
          );
          const defaultIdx = firstIncompleteIdx >= 0 ? firstIncompleteIdx : 0;
          list.forEach((ch, idx) => {
            initialExpanded[ch.id] = idx === defaultIdx;
          });
          setExpanded(initialExpanded);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err.response?.data?.message || 'Không thể tải danh sách chương học.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const summary = useMemo(() => {
    let totalLessons = 0;
    let completedLessons = 0;
    let vizLessons = 0;
    chapters.forEach((ch) => {
      (ch.lessons || []).forEach((ls) => {
        totalLessons += 1;
        if (ls.is_completed) completedLessons += 1;
        if (ls.visualization_type) vizLessons += 1;
      });
    });
    const rate = totalLessons > 0 ? Math.round((completedLessons / totalLessons) * 100) : 0;
    return { totalLessons, completedLessons, vizLessons, rate };
  }, [chapters]);

  const toggleChapter = (id) => {
    setExpanded((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleJumpToChapter = (id) => {
    setExpanded((prev) => ({ ...prev, [id]: true }));
    const el = document.getElementById(`hardware-blade-${id}`);
    if (el) {
      el.scrollIntoView({ behavior: prefersReducedMotion ? 'auto' : 'smooth', block: 'start' });
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col gap-4">
        <Skeleton className="h-9 w-80 max-w-full" />
        <Skeleton className="h-24 w-full rounded-xl" />
        <Skeleton className="h-36 w-full rounded-xl" />
        <Skeleton className="h-36 w-full rounded-xl" />
      </div>
    );
  }

  if (error) {
    return (
      <Alert variant="destructive">
        <AlertCircle aria-hidden="true" />
        <AlertDescription>{error}</AlertDescription>
      </Alert>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-4">
        <div className="flex flex-col gap-1">
          <h1 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Giáo trình C++ Căn bản
          </h1>
          <p className="text-sm text-muted-foreground sm:text-base">
            {chapters.length} chương lý thuyết, {summary.vizLessons} bài có mô phỏng trực quan và bài kiểm tra cuối chương
          </p>
        </div>

        <div className="flex items-center gap-3 font-mono text-xs">
          <Badge variant="teal" className="tabular-nums">
            {summary.completedLessons}/{summary.totalLessons} bài hoàn thành ({summary.rate}%)
          </Badge>
        </div>
      </div>

      {/* Quick-Jump Chapter Bar */}
      {chapters.length > 0 && (
        <div className="scope-well rounded-xl border border-border p-3.5 sm:p-4">
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-muted-foreground">
            <span>CHỌN NHANH CHƯƠNG HỌC</span>
            <span className="tabular-nums text-foreground">TIẾN ĐỘ: {summary.rate}%</span>
          </div>

          <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">
            {chapters.map((ch) => {
              const pad = String(ch.order_index).padStart(2, '0');
              const done = ch.lessons.filter((l) => l.is_completed).length;
              const total = ch.lessons.length;
              const isComplete = total > 0 && done === total;
              const isOpen = Boolean(expanded[ch.id]);

              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => handleJumpToChapter(ch.id)}
                  className={cn(
                    'flex flex-col items-start justify-between rounded-lg border px-2.5 py-2 text-left font-mono transition-colors cursor-pointer keycap-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                    isOpen
                      ? 'border-primary bg-[#1c130e] text-foreground'
                      : isComplete
                        ? 'border-success/50 bg-[#0b1915] text-foreground hover:border-success'
                        : 'border-border bg-card text-muted-foreground hover:border-border-bright hover:text-foreground'
                  )}
                >
                  <div className="flex w-full items-center justify-between">
                    <span className="text-[10px] font-bold">CHƯƠNG {pad}</span>
                    <span
                      className={cn(
                        'size-1.5 rounded-[1.5px]',
                        isComplete ? 'bg-success' : isOpen ? 'bg-primary' : 'bg-border-bright'
                      )}
                      aria-hidden="true"
                    />
                  </div>
                  <span className="mt-1 text-xs font-semibold tabular-nums">
                    {done}/{total} bài
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* 7 Hardware Blades */}
      <div className="flex flex-col gap-4">
        {chapters.map((chapter) => {
          const completedCount = chapter.lessons.filter((l) => l.is_completed).length;
          const totalLessons = chapter.lessons.length;
          const vizCount = chapter.lessons.filter((l) => Boolean(l.visualization_type)).length;
          const chapterRate =
            totalLessons > 0 ? Math.round((completedCount / totalLessons) * 100) : 0;
          const isOpen = Boolean(expanded[chapter.id]);
          const paddedIndex = String(chapter.order_index).padStart(2, '0');

          return (
            <div key={chapter.id} id={`hardware-blade-${chapter.id}`} className="scroll-mt-20">
              <TerminalPane
                moduleCode={`CHƯƠNG ${paddedIndex}`}
                title={`${totalLessons} bài học`}
                icon={Layers}
                accent={chapterRate === 100 && totalLessons > 0 ? 'teal' : 'primary'}
                scanOnMount={false}
                bodyClassName="p-0"
                status={
                  <div className="flex items-center gap-2">
                    <Badge
                      variant={chapterRate === 100 && totalLessons > 0 ? 'success' : 'secondary'}
                      className="tabular-nums"
                    >
                      {completedCount}/{totalLessons} bài
                    </Badge>
                    {vizCount > 0 && (
                      <Badge variant="teal" className="hidden sm:inline-flex">
                        <Cpu aria-hidden="true" />
                        {vizCount} mô phỏng
                      </Badge>
                    )}
                  </div>
                }
                actions={
                  chapter.question_count > 0 ? (
                    <Button asChild size="sm">
                      <Link to={`/quiz/${chapter.id}`}>
                        <ClipboardCheck data-icon="inline-start" aria-hidden="true" />
                        Làm Quiz ({chapter.question_count} câu)
                      </Link>
                    </Button>
                  ) : null
                }
              >
                <div className="grid grid-cols-1 sm:grid-cols-[88px_minmax(0,1fr)]">
                  {/* Architectural Stenciled Module Number Rail */}
                  <div
                    aria-hidden="true"
                    className="hidden sm:flex flex-col items-center justify-center border-r border-border bg-surface-recessed px-2 py-4 select-none"
                  >
                    <span
                      className={cn(
                        'font-display text-4xl font-bold leading-none tabular-nums',
                        chapterRate === 100 && totalLessons > 0
                          ? 'text-success/80'
                          : isOpen
                            ? 'text-primary'
                            : 'text-muted-foreground/45'
                      )}
                    >
                      {paddedIndex}
                    </span>
                    <span className="mt-1 font-mono text-[10px] text-muted-foreground">
                      {chapterRate}%
                    </span>
                  </div>

                  <div className="flex flex-col gap-3.5 px-4 py-4 sm:px-5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <h2 className="font-display text-lg font-bold text-foreground sm:text-xl">
                          {chapter.title}
                        </h2>
                        {chapter.description && (
                          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                            {chapter.description}
                          </p>
                        )}
                      </div>

                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => toggleChapter(chapter.id)}
                        aria-expanded={isOpen}
                        aria-controls={`chapter-panel-${chapter.id}`}
                        className="shrink-0"
                      >
                        <span>{isOpen ? 'Thu gọn' : 'Xem bài học'}</span>
                        <ChevronDown
                          data-icon="inline-end"
                          aria-hidden="true"
                          className={cn(
                            'transition-transform duration-200',
                            isOpen && 'rotate-180'
                          )}
                        />
                      </Button>
                    </div>

                    <Progress
                      value={chapterRate}
                      segments={26}
                      label={`Tiến độ ${chapter.title}`}
                    />
                  </div>
                </div>

                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      id={`chapter-panel-${chapter.id}`}
                      initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
                      animate={
                        prefersReducedMotion ? { opacity: 1 } : { opacity: 1, height: 'auto' }
                      }
                      exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
                      transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                      className="overflow-hidden border-t border-border bg-surface-recessed"
                    >
                      {chapter.lessons.length === 0 ? (
                        <div className="px-5 py-4 text-sm text-muted-foreground">
                          Chưa có bài học trong chương này.
                        </div>
                      ) : (
                        <ul className="divide-y divide-border">
                          {chapter.lessons.map((lesson) => {
                            const pinAddr = `${chapter.order_index}.${lesson.order_index}`;
                            return (
                              <li key={lesson.id}>
                                <Link
                                  to={`/lessons/${lesson.id}`}
                                  className="group flex min-h-13 flex-wrap items-center justify-between gap-3 px-4 py-3 transition-colors duration-150 hover:bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:px-5"
                                >
                                  <div className="flex min-w-0 items-center gap-3">
                                    {lesson.is_completed ? (
                                      <CheckCircle2
                                        className="size-4 shrink-0 text-success"
                                        aria-hidden="true"
                                      />
                                    ) : (
                                      <span
                                        className="size-2.5 shrink-0 rounded-[2px] border border-border-bright bg-card group-hover:border-primary group-hover:bg-primary/30 transition-colors"
                                        aria-hidden="true"
                                      />
                                    )}
                                    <span
                                      className="rounded border border-border bg-card px-1.5 py-0.5 font-mono text-[11px] font-semibold text-primary tabular-nums shrink-0"
                                      translate="no"
                                    >
                                      {pinAddr}
                                    </span>
                                    <span className="truncate text-sm font-medium text-foreground group-hover:text-primary transition-colors">
                                      {lesson.title}
                                    </span>
                                  </div>

                                  <div className="flex flex-wrap items-center gap-2">
                                    {lesson.visualization_type && (
                                      <Badge variant="teal">
                                        <Cpu aria-hidden="true" />
                                        Trực quan hóa
                                      </Badge>
                                    )}
                                    <Badge variant={lesson.is_completed ? 'success' : 'outline'}>
                                      {lesson.is_completed ? 'Đã xong' : 'Chưa học'}
                                    </Badge>
                                  </div>
                                </Link>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>
              </TerminalPane>
            </div>
          );
        })}
      </div>
    </div>
  );
}
