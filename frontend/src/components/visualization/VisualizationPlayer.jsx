import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ChevronRight,
  Cpu,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Alert, AlertDescription } from '@/components/ui/alert.jsx';
import { Badge } from '@/components/ui/badge.jsx';
import { Button } from '@/components/ui/button.jsx';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select.jsx';
import { Slider } from '@/components/ui/slider.jsx';
import LoopRenderer from './renderers/LoopRenderer.jsx';
import ArrayRenderer from './renderers/ArrayRenderer.jsx';
import RecursionStackRenderer from './renderers/RecursionStackRenderer.jsx';
import SortingRenderer from './renderers/SortingRenderer.jsx';
import TreeGraphRenderer from './renderers/TreeGraphRenderer.jsx';

const RENDERERS = {
  loop: LoopRenderer,
  array: ArrayRenderer,
  recursion_stack: RecursionStackRenderer,
  sorting: SortingRenderer,
  tree_graph: TreeGraphRenderer,
};

const TYPE_LABELS = {
  loop: 'VÒNG LẶP',
  array: 'MẢNG 1 CHIỀU',
  recursion_stack: 'NGĂN XẾP ĐỆ QUY',
  sorting: 'SẮP XẾP',
  tree_graph: 'CÂY & ĐỒ THỊ',
};

export default function VisualizationPlayer({ type, data }) {
  const steps = useMemo(() => (Array.isArray(data?.steps) ? data.steps : []), [data]);
  const [stepIndex, setStepIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speedMs, setSpeedMs] = useState(1100);

  useEffect(() => {
    setStepIndex(0);
    setIsPlaying(false);
  }, [type, data]);

  useEffect(() => {
    if (!isPlaying || steps.length === 0) return undefined;

    if (stepIndex >= steps.length - 1) {
      setIsPlaying(false);
      return undefined;
    }

    const timer = setTimeout(() => {
      setStepIndex((prev) => {
        const next = prev + 1;
        if (next >= steps.length - 1) {
          setIsPlaying(false);
        }
        return Math.min(next, steps.length - 1);
      });
    }, speedMs);

    return () => clearTimeout(timer);
  }, [isPlaying, stepIndex, steps.length, speedMs]);

  if (!type || !data || steps.length === 0) {
    return null;
  }

  const currentStep = steps[stepIndex] || steps[0];
  const codeLines = (data.code || '').split('\n');
  const StageRenderer = RENDERERS[type];

  const handlePlay = () => {
    if (stepIndex >= steps.length - 1) {
      setStepIndex(0);
    }
    setIsPlaying(true);
  };

  const handlePause = () => setIsPlaying(false);

  const handlePrev = () => {
    setIsPlaying(false);
    setStepIndex((prev) => Math.max(0, prev - 1));
  };

  const handleNext = () => {
    setIsPlaying(false);
    setStepIndex((prev) => Math.min(steps.length - 1, prev + 1));
  };

  const handleReset = () => {
    setIsPlaying(false);
    setStepIndex(0);
  };

  const stepPad = String(stepIndex + 1).padStart(2, '0');
  const totalPad = String(steps.length).padStart(2, '0');

  return (
    <div className="p-px bg-border-bright chamfer-shell">
      <section
        aria-label="Trình mô phỏng trực quan hóa thuật toán"
        className="overflow-hidden bg-card chamfer-inner"
      >
        {/* Logic Analyzer Instrument Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-[#0d1016] px-4 py-3">
          <div className="flex min-w-0 items-center gap-3">
            <span
              className={cn(
                'size-2.5 shrink-0 rounded-[2px]',
                isPlaying
                  ? 'bg-primary animate-pulse shadow-[0_1px_8px_rgba(255,77,0,0.75)]'
                  : 'bg-accent-teal shadow-[0_1px_6px_rgba(0,229,160,0.6)]'
              )}
              aria-hidden="true"
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] font-semibold">
                <span className="rounded border border-border-bright bg-surface-recessed px-1.5 py-0.5 text-foreground">
                  TRỰC QUAN HÓA
                </span>
                <span className="text-accent-teal">
                  <Cpu className="mr-1 inline size-3.5" aria-hidden="true" />
                  {TYPE_LABELS[type] || type}
                </span>
              </div>
              <h3 className="mt-1 font-display text-base font-bold text-foreground sm:text-lg">
                {data.title}
              </h3>
            </div>
          </div>

          <div className="flex items-center gap-2 font-mono">
            <Badge variant={isPlaying ? 'default' : 'teal'}>
              {isPlaying ? 'Đang chạy' : 'Tạm dừng'}
            </Badge>
            <span className="rounded-md border border-border-bright bg-surface-recessed px-2.5 py-1 text-xs font-bold text-foreground tabular-nums">
              Bước {stepPad} / {totalPad}
            </span>
          </div>
        </div>

        {data.description && (
          <div className="border-b border-border bg-[#10131a] px-4 py-2.5 text-xs leading-relaxed text-muted-foreground sm:text-sm">
            {data.description}
          </div>
        )}

        {/* Dual-Channel Split Stage */}
        <div className="grid grid-cols-1 gap-4 p-4 2xl:grid-cols-[minmax(0,1fr)_minmax(0,1.18fr)]">
          {/* Channel A: C++ Source Code Execution Trace */}
          <div className="flex min-w-0 flex-col gap-2">
            <div className="flex items-center justify-between gap-2 font-mono text-xs text-muted-foreground">
              <span>MÃ NGUỒN C++</span>
              <span className="text-primary font-semibold tabular-nums">
                Đang chạy dòng {String(currentStep.highlightLine).padStart(2, '0')}
              </span>
            </div>

            <div className="overflow-x-auto rounded-xl border border-border bg-surface-recessed p-2 font-mono text-xs leading-6 sm:text-[13px]">
              {codeLines.map((lineText, idx) => {
                const lineNum = idx + 1;
                const isActive = lineNum === currentStep.highlightLine;
                return (
                  <div
                    key={lineNum}
                    className={cn(
                      'relative flex items-center gap-2.5 rounded-md px-2.5 py-0.5 whitespace-pre',
                      isActive ? 'text-foreground' : 'text-muted-foreground'
                    )}
                  >
                    {isActive && (
                      <motion.div
                        layoutId={`viz-exec-line-${type}`}
                        transition={{ type: 'spring', stiffness: 450, damping: 36 }}
                        className="pointer-events-none absolute inset-0 rounded-md border border-primary/55 bg-primary/14"
                        aria-hidden="true"
                      />
                    )}
                    <span className="relative z-10 flex w-4 items-center justify-center">
                      {isActive && (
                        <ChevronRight className="size-3.5 text-primary" aria-hidden="true" />
                      )}
                    </span>
                    <span
                      className={cn(
                        'relative z-10 w-5 select-none text-right tabular-nums',
                        isActive ? 'text-primary font-bold' : 'text-muted-foreground/60'
                      )}
                    >
                      {lineNum}
                    </span>
                    <span className="relative z-10">{lineText || ' '}</span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Channel B: Visual Stage + Step Explanation + Variable Watch Table */}
          <div className="flex min-w-0 flex-col gap-3.5">
            <div className="flex items-center justify-between font-mono text-xs text-muted-foreground">
              <span>MÔ PHỎNG TRỰC QUAN</span>
              <span className="text-accent-teal">TRẠNG THÁI HIỆN TẠI</span>
            </div>

            <div className="scope-well min-h-44 rounded-xl border border-border p-3.5 sm:p-4">
              {StageRenderer ? (
                <StageRenderer visualState={currentStep.visualState} />
              ) : (
                <Alert variant="warning">
                  <AlertDescription>
                    Chưa hỗ trợ bộ hiển thị cho loại <code>{type}</code>.
                  </AlertDescription>
                </Alert>
              )}
            </div>

            <Alert variant="info">
              <AlertDescription>
                <strong className="font-display text-accent-teal">
                  Bước {currentStep.stepNumber}:
                </strong>{' '}
                <span className="text-foreground">{currentStep.explanation}</span>
              </AlertDescription>
            </Alert>

            <div className="flex flex-col gap-1.5">
              <div className="font-mono text-xs text-muted-foreground">
                GIÁ TRỊ BIẾN HIỆN TẠI
              </div>
              <div className="overflow-x-auto rounded-xl border border-border bg-surface-recessed">
                <table className="w-full border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-border bg-[#0f131b] text-left font-mono text-muted-foreground">
                      <th className="px-3.5 py-2 font-medium">TÊN BIẾN</th>
                      <th className="px-3.5 py-2 font-medium">GIÁ TRỊ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border font-mono tabular-nums">
                    {Object.entries(currentStep.variables || {}).map(([varName, varValue]) => (
                      <tr key={varName}>
                        <td className="px-3.5 py-2 font-semibold text-primary">{varName}</td>
                        <td className="px-3.5 py-2 text-accent-teal">
                          {varValue === null ? 'chưa gán' : String(varValue)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>

        {/* Tactile Hardware Transport Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-[#0d1016] px-4 py-3">
          <div className="flex flex-wrap items-center gap-2">
            {!isPlaying ? (
              <Button type="button" size="sm" onClick={handlePlay}>
                <Play data-icon="inline-start" aria-hidden="true" />
                Phát
              </Button>
            ) : (
              <Button type="button" variant="secondary" size="sm" onClick={handlePause}>
                <Pause data-icon="inline-start" aria-hidden="true" />
                Tạm dừng
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handlePrev}
              disabled={stepIndex <= 0}
              aria-label="Bước trước"
            >
              <SkipBack data-icon="inline-start" aria-hidden="true" />
              <span className="hidden sm:inline">Bước trước</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleNext}
              disabled={stepIndex >= steps.length - 1}
              aria-label="Bước tiếp theo"
            >
              <span className="hidden sm:inline">Bước tiếp</span>
              <SkipForward data-icon="inline-end" aria-hidden="true" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleReset}
              aria-label="Đặt lại về bước đầu"
            >
              <RotateCcw data-icon="inline-start" aria-hidden="true" />
              <span className="hidden sm:inline">Đặt lại</span>
            </Button>
          </div>

          <div className="flex min-w-52 flex-1 items-center gap-3 sm:max-w-xs">
            <Slider
              min={0}
              max={Math.max(0, steps.length - 1)}
              step={1}
              value={[stepIndex]}
              onValueChange={([val]) => {
                setIsPlaying(false);
                setStepIndex(val);
              }}
              aria-label="Thanh trượt bước thực thi"
              className="flex-1"
            />

            <Select
              value={String(speedMs)}
              onValueChange={(val) => setSpeedMs(Number(val))}
            >
              <SelectTrigger className="w-24 min-h-9 font-mono text-xs" aria-label="Tốc độ phát">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value="1600">0.75x</SelectItem>
                  <SelectItem value="1100">1.0x</SelectItem>
                  <SelectItem value="650">1.5x</SelectItem>
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>
        </div>
      </section>
    </div>
  );
}
