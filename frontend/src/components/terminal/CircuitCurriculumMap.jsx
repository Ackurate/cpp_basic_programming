import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  Cpu,
  Play,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge.jsx';
import { Button } from '@/components/ui/button.jsx';
import { Progress } from '@/components/ui/progress.jsx';
import { cn } from '@/lib/utils';

export function CircuitCurriculumMap({ chapters = [] }) {
  const enrichedChapters = useMemo(() => {
    let foundCurrent = false;
    return chapters.map((ch) => {
      const lessons = Array.isArray(ch.lessons) ? ch.lessons : [];
      const total = lessons.length;
      const completed = lessons.filter((l) => l.is_completed).length;
      const rate = total > 0 ? Math.round((completed / total) * 100) : 0;
      const isDone = total > 0 && completed === total;
      let state = 'pending';
      if (isDone) {
        state = 'done';
      } else if (!foundCurrent) {
        state = 'active';
        foundCurrent = true;
      } else if (completed > 0) {
        state = 'active';
      }
      const nextLesson = lessons.find((l) => !l.is_completed) || lessons[0] || null;
      return {
        ...ch,
        lessons,
        total,
        completed,
        rate,
        state,
        nextLesson,
      };
    });
  }, [chapters]);

  const [selectedId, setSelectedId] = useState(null);

  useEffect(() => {
    if (enrichedChapters.length === 0) return;
    if (selectedId && enrichedChapters.some((c) => c.id === selectedId)) return;
    const defaultChapter =
      enrichedChapters.find((c) => c.state === 'active') || enrichedChapters[0];
    setSelectedId(defaultChapter.id);
  }, [enrichedChapters, selectedId]);

  if (enrichedChapters.length === 0) {
    return null;
  }

  const selected =
    enrichedChapters.find((c) => c.id === selectedId) || enrichedChapters[0];
  const selectedPad = String(selected.order_index).padStart(2, '0');

  return (
    <div className="flex flex-col gap-4">
      {/* Calibrated PCB Bus Board */}
      <div className="scope-well relative rounded-xl border border-border p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]">
          <span className="text-muted-foreground">
            CHỌN CHƯƠNG ĐỂ XEM CHI TIẾT &amp; BÀI HỌC
          </span>
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5 text-success">
              <span className="size-2 rounded-[2px] bg-success" aria-hidden="true" />
              ĐÃ XONG
            </span>
            <span className="inline-flex items-center gap-1.5 text-primary">
              <span className="size-2 rounded-[2px] bg-primary" aria-hidden="true" />
              ĐANG HỌC
            </span>
          </div>
        </div>

        {/* 7 Silicon IC Nodes Connected by Trace Rail */}
        <div className="relative">
          {/* Desktop Horizontal Copper/Mint Bus Trace behind chips */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 right-6 left-6 hidden h-0.5 -translate-y-1/2 bg-border-bright sm:block"
          />

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-7">
            {enrichedChapters.map((ch) => {
              const pad = String(ch.order_index).padStart(2, '0');
              const isSelected = ch.id === selected.id;
              const isDone = ch.state === 'done';
              const isActive = ch.state === 'active';

              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => setSelectedId(ch.id)}
                  aria-pressed={isSelected}
                  className={cn(
                    'group relative z-10 flex flex-col items-start justify-between gap-2 rounded-lg border p-2.5 text-left font-mono transition-[border-color,background-color,transform] duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                    isSelected
                      ? 'border-primary bg-[#1c130e] -translate-y-0.5 shadow-[0_6px_16px_-6px_rgba(255,77,0,0.45)]'
                      : isDone
                        ? 'border-success/50 bg-[#0b1915] hover:border-success'
                        : isActive
                          ? 'border-primary/45 bg-[#151210] hover:border-primary'
                          : 'border-border bg-[#0d1016] hover:border-border-bright'
                  )}
                >
                  <div className="flex w-full items-center justify-between gap-1">
                    <span
                      className={cn(
                        'text-[10px] font-bold',
                        isDone
                          ? 'text-success'
                          : isSelected || isActive
                            ? 'text-primary'
                            : 'text-muted-foreground'
                      )}
                    >
                      CHƯƠNG {pad}
                    </span>
                    <span
                      className={cn(
                        'size-2 rounded-[2px]',
                        isDone
                          ? 'bg-success'
                          : isSelected || isActive
                            ? 'bg-primary'
                            : 'bg-border-bright'
                      )}
                      aria-hidden="true"
                    />
                  </div>

                  <div className="w-full">
                    <div className="font-display text-lg font-bold leading-none text-foreground tabular-nums">
                      {ch.rate}%
                    </div>
                    <div className="mt-1 text-[10px] text-muted-foreground tabular-nums">
                      {ch.completed}/{ch.total} bài
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Diagnostic Inspector Dock for Selected IC Node */}
      <div className="rounded-xl border border-border bg-surface-chassis p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={selected.state === 'done' ? 'success' : 'default'}>
                CHƯƠNG {selectedPad}
              </Badge>
              <span className="font-mono text-xs text-muted-foreground tabular-nums">
                {selected.completed} / {selected.total} bài đã hoàn thành
              </span>
            </div>
            <h3 className="mt-2 font-display text-lg font-bold text-foreground sm:text-xl">
              {selected.title}
            </h3>
            {selected.description && (
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                {selected.description}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {selected.nextLesson && (
              <Button asChild size="sm">
                <Link to={`/lessons/${selected.nextLesson.id}`}>
                  <Play data-icon="inline-start" aria-hidden="true" />
                  {selected.completed === selected.total
                    ? 'Ôn lại từ đầu'
                    : 'Học bài tiếp theo'}
                </Link>
              </Button>
            )}
            {selected.question_count > 0 && (
              <Button asChild variant="outline" size="sm">
                <Link to={`/quiz/${selected.id}`}>
                  <ClipboardCheck data-icon="inline-start" aria-hidden="true" />
                  Làm Quiz ({selected.question_count} câu)
                </Link>
              </Button>
            )}
          </div>
        </div>

        <div className="mt-3.5">
          <Progress
            value={selected.rate}
            segments={24}
            label={`Tiến độ ${selected.title}`}
          />
        </div>

        {selected.lessons.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border pt-3.5">
            {selected.lessons.map((ls) => (
              <Link
                key={ls.id}
                to={`/lessons/${ls.id}`}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  ls.is_completed
                    ? 'border-success/40 bg-success/10 text-foreground hover:border-success'
                    : 'border-border bg-surface-recessed text-muted-foreground hover:border-primary/50 hover:text-foreground'
                )}
              >
                {ls.is_completed ? (
                  <CheckCircle2 className="size-3 text-success shrink-0" aria-hidden="true" />
                ) : (
                  <span className="size-1.5 rounded-[1.5px] bg-primary shrink-0" aria-hidden="true" />
                )}
                <span className="font-mono font-semibold text-primary tabular-nums">
                  {selected.order_index}.{ls.order_index}
                </span>
                <span className="max-w-48 truncate">{ls.title}</span>
                {ls.visualization_type && (
                  <Cpu className="size-3 text-accent-teal shrink-0" aria-hidden="true" />
                )}
              </Link>
            ))}

            <Link
              to="/chapters"
              className="ml-auto inline-flex items-center gap-1 font-mono text-xs text-accent-teal hover:underline"
            >
              Xem tất cả chương
              <ArrowRight className="size-3.5" aria-hidden="true" />
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
