import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';

function formatSimAddr(idx) {
  const addr = 0x100 + idx * 4;
  return `0x0${addr.toString(16).toUpperCase()}`;
}

export default function ArrayRenderer({ visualState = {} }) {
  const { items = [], activeIndices = [], bestIndex = null, note = '' } = visualState;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-xs text-muted-foreground tabular-nums">
        <span>MẢNG 1 CHIỀU ({items.length} PHẦN TỬ)</span>
        <span className="text-[11px]">Địa chỉ giả lập (4 byte/ô)</span>
      </div>

      <div className="flex flex-wrap items-stretch gap-2">
        {items.map((val, idx) => {
          const isActive = activeIndices.includes(idx);
          const isBest = bestIndex === idx;
          return (
            <motion.div
              key={idx}
              layout
              transition={{ type: 'spring', stiffness: 420, damping: 32 }}
              className={cn(
                'flex min-w-16 flex-col items-center justify-between rounded-lg border px-2.5 py-2 text-center font-mono tabular-nums transition-colors duration-150',
                isBest
                  ? 'border-success bg-[#0b1f19] text-foreground'
                  : isActive
                    ? 'border-primary bg-[#1c130e] text-foreground -translate-y-0.5'
                    : 'border-border bg-card text-foreground'
              )}
            >
              <span className="text-[10px] text-muted-foreground">a[{idx}]</span>
              <span className="my-1 text-base font-bold">{val}</span>
              <span
                className={cn(
                  'text-[9px]',
                  isBest
                    ? 'font-bold text-success'
                    : isActive
                      ? 'text-primary'
                      : 'text-muted-foreground/75'
                )}
              >
                {isBest ? 'MAX' : formatSimAddr(idx)}
              </span>
            </motion.div>
          );
        })}
      </div>

      {note && <div className="text-xs leading-relaxed text-muted-foreground">{note}</div>}
    </div>
  );
}
