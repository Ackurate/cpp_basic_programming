import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge.jsx';

export default function SortingRenderer({ visualState = {} }) {
  const {
    items = [],
    comparingIndices = [],
    swappingIndices = [],
    sortedIndices = [],
  } = visualState;

  const maxAbs = Math.max(
    1,
    ...items.map((v) => Math.abs(Number(v) || 0))
  );

  return (
    <div className="flex flex-col gap-3.5">
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="warning">Đang so sánh</Badge>
        <Badge variant="destructive">Đang hoán đổi</Badge>
        <Badge variant="success">Đã cố định</Badge>
      </div>

      <div className="flex flex-wrap items-end gap-2 pt-2">
        {items.map((val, idx) => {
          const isSwapping = swappingIndices.includes(idx);
          const isComparing = comparingIndices.includes(idx);
          const isSorted = sortedIndices.includes(idx);
          const barHeight = Math.max(14, Math.round((Math.abs(Number(val) || 0) / maxAbs) * 64));

          return (
            <motion.div
              key={idx}
              layout
              transition={{ type: 'spring', stiffness: 420, damping: 32 }}
              className="flex min-w-13 flex-col items-center gap-1.5 font-mono tabular-nums"
            >
              {/* Proportional Signal Bar */}
              <div className="flex h-17 w-full items-end justify-center px-1.5">
                <div
                  style={{ height: `${barHeight}px` }}
                  className={cn(
                    'w-full rounded-t-[3px] border transition-colors duration-150',
                    isSwapping
                      ? 'border-destructive bg-destructive/40'
                      : isComparing
                        ? 'border-warning bg-warning/40'
                        : isSorted
                          ? 'border-success bg-success/35'
                          : 'border-border-bright bg-[#1b202b]'
                  )}
                />
              </div>

              {/* Value Register Cell */}
              <div
                className={cn(
                  'flex w-full flex-col items-center rounded-lg border px-2 py-1.5 text-center transition-colors duration-150',
                  isSwapping
                    ? 'border-destructive bg-destructive/15 text-foreground -translate-y-0.5'
                    : isComparing
                      ? 'border-warning bg-warning/15 text-foreground'
                      : isSorted
                        ? 'border-success bg-success/15 text-foreground'
                        : 'border-border bg-card text-foreground'
                )}
              >
                <span className="text-[10px] text-muted-foreground">[{idx}]</span>
                <span className="text-sm font-bold">{val}</span>
              </div>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}
