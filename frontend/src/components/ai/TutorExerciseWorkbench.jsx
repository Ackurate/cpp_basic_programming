import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Code2,
  Lightbulb,
  Loader2,
  Play,
  RotateCcw,
  Sparkles,
  Wrench,
} from 'lucide-react';
import MarkdownRenderer from '@/components/common/MarkdownRenderer.jsx';
import { Badge } from '@/components/ui/badge.jsx';
import { Button } from '@/components/ui/button.jsx';
import { Input } from '@/components/ui/input.jsx';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select.jsx';
import { Textarea } from '@/components/ui/textarea.jsx';
import { cn } from '@/lib/utils';

const CPP_STARTER = `#include <iostream>
using namespace std;

int main() {
  // Viết lời giải C++ của bạn tại đây
  return 0;
}`;

const STATUS_BADGE = {
  assigned: { label: 'Chưa nộp', variant: 'outline' },
  submitted: { label: 'Đã nộp', variant: 'secondary' },
  passed: { label: 'Đạt yêu cầu', variant: 'success' },
  needs_work: { label: 'Cần sửa thêm', variant: 'warning' },
};

const DIFFICULTY_LABEL = {
  easy: 'Dễ',
  medium: 'Trung bình',
  hard: 'Khó',
};

const TYPE_LABEL = {
  coding: 'Viết code C++',
  debug: 'Tìm & sửa lỗi',
  trace_output: 'Đoán Output',
};

export default function TutorExerciseWorkbench({
  session,
  exercises = [],
  chapters = [],
  generating = false,
  submitting = false,
  revealingHint = false,
  onGenerateExercise,
  onRevealHint,
  onSubmitSolution,
}) {
  const [chapterId, setChapterId] = useState(session?.chapter_id ? String(session.chapter_id) : 'none');
  const [difficulty, setDifficulty] = useState('medium');
  const [exerciseType, setExerciseType] = useState('coding');
  const [focusTopic, setFocusTopic] = useState('');

  const [selectedExerciseId, setSelectedExerciseId] = useState(exercises[0]?.id || null);
  const [code, setCode] = useState(CPP_STARTER);

  useEffect(() => {
    if (session?.chapter_id) {
      setChapterId(String(session.chapter_id));
    }
  }, [session?.chapter_id]);

  useEffect(() => {
    if (exercises.length === 0) {
      setSelectedExerciseId(null);
      return;
    }
    const found = exercises.find((ex) => ex.id === selectedExerciseId);
    const target = found || exercises[0];
    setSelectedExerciseId(target.id);
    setCode(target.latest_submission || CPP_STARTER);
  }, [exercises, selectedExerciseId]);

  const activeExercise = exercises.find((ex) => ex.id === selectedExerciseId) || exercises[0] || null;

  const handleSelectExercise = (ex) => {
    setSelectedExerciseId(ex.id);
    setCode(ex.latest_submission || CPP_STARTER);
  };

  const handleGenerate = async (e) => {
    e.preventDefault();
    const created = await onGenerateExercise({
      chapter_id: chapterId !== 'none' ? Number(chapterId) : null,
      difficulty,
      exercise_type: exerciseType,
      focus_topic: focusTopic.trim() || undefined,
    });
    if (created) {
      setSelectedExerciseId(created.id);
      setCode(CPP_STARTER);
      setFocusTopic('');
    }
  };

  const handleEditorKeyDown = (e) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      const target = e.currentTarget;
      const start = target.selectionStart;
      const end = target.selectionEnd;
      const nextValue = `${code.slice(0, start)}  ${code.slice(end)}`;
      setCode(nextValue);
      requestAnimationFrame(() => {
        target.selectionStart = target.selectionEnd = start + 2;
      });
    }
  };

  const statusInfo = activeExercise
    ? STATUS_BADGE[activeExercise.status] || STATUS_BADGE.assigned
    : null;

  return (
    <div className="flex flex-col gap-4">
      {/* Exercise Generator Toolbar */}
      <form
        onSubmit={handleGenerate}
        className="grid grid-cols-1 gap-3 rounded-xl border border-border bg-surface-recessed p-3.5 sm:grid-cols-2 2xl:grid-cols-12 2xl:items-end"
      >
        <div className="flex flex-col gap-1 sm:col-span-2 2xl:col-span-4">
          <span className="font-mono text-[10px] font-semibold text-muted-foreground">CHƯƠNG / CHỦ ĐỀ</span>
          <Select value={chapterId} onValueChange={setChapterId}>
            <SelectTrigger className="min-h-9 w-full text-xs" aria-label="Chọn chương giao bài tập">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value="none">Tổng hợp C++ căn bản</SelectItem>
                {chapters.map((ch) => (
                  <SelectItem key={ch.id} value={String(ch.id)}>
                    Ch.{ch.order_index}: {ch.title}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-col gap-1 2xl:col-span-2">
          <span className="font-mono text-[10px] font-semibold text-muted-foreground">ĐỘ KHÓ</span>
          <Select value={difficulty} onValueChange={setDifficulty}>
            <SelectTrigger className="min-h-9 w-full text-xs" aria-label="Chọn độ khó">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value="easy">Dễ</SelectItem>
                <SelectItem value="medium">Trung bình</SelectItem>
                <SelectItem value="hard">Khó</SelectItem>
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-col gap-1 2xl:col-span-2">
          <span className="font-mono text-[10px] font-semibold text-muted-foreground">DẠNG BÀI</span>
          <Select value={exerciseType} onValueChange={setExerciseType}>
            <SelectTrigger className="min-h-9 w-full text-xs" aria-label="Chọn dạng bài">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                <SelectItem value="coding">Viết code C++</SelectItem>
                <SelectItem value="debug">Tìm &amp; sửa lỗi</SelectItem>
                <SelectItem value="trace_output">Đoán Output</SelectItem>
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-col gap-1 sm:col-span-2 2xl:col-span-2">
          <span className="font-mono text-[10px] font-semibold text-muted-foreground">
            TRỌNG TÂM (TÙY CHỌN)
          </span>
          <Input
            aria-label="Chủ đề trọng tâm"
            value={focusTopic}
            onChange={(e) => setFocusTopic(e.target.value)}
            placeholder="VD: vòng lặp lồng, con trỏ…"
            className="h-9 text-xs"
          />
        </div>

        <div className="sm:col-span-2 2xl:col-span-2">
          <Button type="submit" disabled={generating} className="w-full min-h-9 whitespace-nowrap text-xs">
            {generating ? (
              <>
                <Loader2 className="animate-spin" data-icon="inline-start" aria-hidden="true" />
                Đang tạo…
              </>
            ) : (
              <>
                <Sparkles data-icon="inline-start" aria-hidden="true" />
                Giao bài mới
              </>
            )}
          </Button>
        </div>
      </form>

      {/* Exercise Switcher if multiple exercises exist in this session */}
      {exercises.length > 1 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <span className="font-mono text-[11px] text-muted-foreground shrink-0">
            BÀI TRONG PHIÊN:
          </span>
          {exercises.map((ex, idx) => (
            <button
              key={ex.id}
              type="button"
              onClick={() => handleSelectExercise(ex)}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-mono text-xs whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                ex.id === activeExercise?.id
                  ? 'border-primary/60 bg-primary/15 text-foreground'
                  : 'border-border bg-surface-recessed text-muted-foreground hover:text-foreground'
              )}
            >
              <span>#{exercises.length - idx}</span>
              <span className="max-w-36 truncate">{ex.title}</span>
              {ex.status === 'passed' && <CheckCircle2 className="size-3 text-success" aria-hidden="true" />}
            </button>
          ))}
        </div>
      )}

      {!activeExercise ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-border-bright bg-surface-recessed px-5 py-10 text-center">
          <Code2 className="size-8 text-primary" aria-hidden="true" />
          <div className="max-w-md">
            <h3 className="font-display text-base font-bold text-foreground">
              Chưa có bài tập nào trong phiên này
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              Chọn chương, độ khó và dạng bài ở thanh phía trên rồi bấm <strong>Giao bài mới</strong> để Gia sư AI ra đề và chấm code cho bạn.
            </p>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)]">
          {/* Left: Problem Statement & Progressive Hints */}
          <div className="flex flex-col gap-3 rounded-xl border border-border bg-surface-recessed p-4">
            <div className="flex flex-wrap items-start justify-between gap-2 border-b border-border pb-3">
              <div className="min-w-0">
                <h3 className="font-display text-base font-bold text-foreground">
                  {activeExercise.title}
                </h3>
                {activeExercise.chapter_title && (
                  <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                    {activeExercise.chapter_title}
                  </p>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <Badge variant="outline">
                  {DIFFICULTY_LABEL[activeExercise.difficulty] || activeExercise.difficulty}
                </Badge>
                <Badge variant="secondary">
                  {TYPE_LABEL[activeExercise.exercise_type] || activeExercise.exercise_type}
                </Badge>
                {statusInfo && <Badge variant={statusInfo.variant}>{statusInfo.label}</Badge>}
                {activeExercise.score !== null && (
                  <Badge variant={activeExercise.score >= 7 ? 'teal' : 'warning'}>
                    {activeExercise.score}/10
                  </Badge>
                )}
              </div>
            </div>

            <div className="text-sm">
              <MarkdownRenderer content={activeExercise.prompt_md} />
            </div>

            {/* Progressive Hints */}
            <div className="mt-auto flex flex-col gap-2.5 border-t border-border pt-3">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold text-accent-copper">
                  <Lightbulb className="size-3.5" aria-hidden="true" />
                  GỢI Ý TỪNG BƯỚC ({activeExercise.revealed_hints}/{activeExercise.total_hints})
                </span>
                {activeExercise.revealed_hints < activeExercise.total_hints && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={revealingHint}
                    onClick={() => onRevealHint(activeExercise.id)}
                  >
                    {revealingHint ? 'Đang mở…' : 'Mở gợi ý tiếp theo'}
                  </Button>
                )}
              </div>

              {activeExercise.visible_hints?.length > 0 && (
                <div className="flex flex-col gap-2">
                  {activeExercise.visible_hints.map((hint, idx) => (
                    <div
                      key={idx}
                      className="rounded-lg border border-accent-copper/35 bg-accent-copper/10 px-3 py-2 text-xs leading-relaxed text-foreground"
                    >
                      <span className="font-mono font-bold text-accent-copper">
                        Gợi ý #{idx + 1}:{' '}
                      </span>
                      {hint}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right: Code / Answer Editor & AI Grading Feedback */}
          <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-2.5 rounded-xl border border-border bg-surface-recessed p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-xs font-semibold text-foreground">
                  TRÌNH SOẠN THẢO BÀI LÀM (C++17)
                </span>
                <div className="flex items-center gap-1.5">
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => setCode(CPP_STARTER)}
                  >
                    <RotateCcw data-icon="inline-start" aria-hidden="true" />
                    Khung mẫu
                  </Button>
                </div>
              </div>

              <Textarea
                aria-label="Trình soạn thảo lời giải C++"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                onKeyDown={handleEditorKeyDown}
                spellCheck={false}
                placeholder="Nhập code C++ hoặc lời giải của bạn tại đây (hỗ trợ phím Tab)…"
                className="min-h-60 font-mono text-xs leading-relaxed bg-[#07080a]"
                disabled={submitting}
              />

              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-[11px] text-muted-foreground">
                  Số lần nộp: {activeExercise.attempts} • Gia sư AI phân tích logic &amp; chấm điểm
                </span>
                <Button
                  type="button"
                  variant="teal"
                  disabled={submitting || !code.trim()}
                  onClick={() => onSubmitSolution(activeExercise.id, code)}
                >
                  {submitting ? (
                    <>
                      <Loader2 className="animate-spin" data-icon="inline-start" aria-hidden="true" />
                      Gia sư đang chấm…
                    </>
                  ) : (
                    <>
                      <Play data-icon="inline-start" aria-hidden="true" />
                      Nộp bài để Gia sư chấm
                    </>
                  )}
                </Button>
              </div>
            </div>

            {activeExercise.latest_feedback_md && (
              <div
                className={cn(
                  'flex flex-col gap-2.5 rounded-xl border p-4',
                  activeExercise.status === 'passed'
                    ? 'border-success/45 bg-success/5'
                    : 'border-warning/45 bg-warning/5'
                )}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2">
                  <span className="inline-flex items-center gap-1.5 font-display text-sm font-bold text-foreground">
                    {activeExercise.status === 'passed' ? (
                      <CheckCircle2 className="size-4 text-success" aria-hidden="true" />
                    ) : (
                      <Wrench className="size-4 text-warning" aria-hidden="true" />
                    )}
                    Đánh giá của Gia sư AI
                  </span>
                  {activeExercise.score !== null && (
                    <Badge variant={activeExercise.score >= 7 ? 'success' : 'warning'}>
                      Điểm: {activeExercise.score}/10
                    </Badge>
                  )}
                </div>
                <div className="text-sm">
                  <MarkdownRenderer content={activeExercise.latest_feedback_md} />
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
