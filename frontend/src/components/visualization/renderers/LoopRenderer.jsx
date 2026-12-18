import { Check, ChevronRight, X } from 'lucide-react';
import { Badge } from '@/components/ui/badge.jsx';
import { Progress } from '@/components/ui/progress.jsx';

export default function LoopRenderer({ visualState = {} }) {
  const {
    iteration = 0,
    maxIterations = 0,
    condition = '',
    conditionResult = null,
    phase = 'init',
    history = [],
  } = visualState;

  const loopPct =
    maxIterations > 0 ? Math.min(100, Math.round((iteration / maxIterations) * 100)) : 0;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="teal" className="font-mono tabular-nums">
          Lần lặp: {iteration} / {maxIterations}
        </Badge>
        <Badge variant="secondary" className="font-mono">
          Pha: {phase}
        </Badge>
        {conditionResult !== null && (
          <Badge variant={conditionResult ? 'success' : 'destructive'} className="font-mono">
            {conditionResult ? <Check aria-hidden="true" /> : <X aria-hidden="true" />}
            {condition} ({conditionResult ? 'Đúng' : 'Sai'})
          </Badge>
        )}
      </div>

      {maxIterations > 0 && (
        <Progress
          value={loopPct}
          segments={Math.min(20, Math.max(5, maxIterations))}
          label="Tiến trình chu kỳ vòng lặp"
        />
      )}

      {condition && conditionResult === null && (
        <div className="text-xs text-muted-foreground">
          Biểu thức: <strong className="font-mono text-foreground">{condition}</strong>
        </div>
      )}

      <div className="flex flex-col gap-1.5">
        <div className="font-mono text-xs text-muted-foreground">
          NHẬT KÝ THỰC THI VÒNG LẶP
        </div>
        {history.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border-bright bg-card/60 px-3 py-2.5 text-xs text-muted-foreground">
            Chưa thực thi vòng lặp nào.
          </div>
        ) : (
          <ul className="flex flex-col gap-1.5 rounded-lg border border-border bg-card p-3 font-mono text-xs text-foreground">
            {history.map((item, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <ChevronRight
                  className="mt-0.5 size-3.5 shrink-0 text-primary"
                  aria-hidden="true"
                />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
