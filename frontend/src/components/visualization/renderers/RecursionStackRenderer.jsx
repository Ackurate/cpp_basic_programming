import { AnimatePresence, motion } from 'framer-motion';
import { Layers } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Alert, AlertDescription } from '@/components/ui/alert.jsx';
import { Badge } from '@/components/ui/badge.jsx';

function formatStackAddr(idx) {
  const addr = 0xfff0 - idx * 8;
  return `0x${addr.toString(16).toUpperCase()}`;
}

export default function RecursionStackRenderer({ visualState = {} }) {
  const { frames = [], activeFrameIndex = -1 } = visualState;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2 font-mono text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-2">
          <Layers className="size-3.5 text-accent-teal" aria-hidden="true" />
          NGĂN XẾP LỜI GỌI HÀM (ĐỈNH Ở TRÊN)
        </span>
        <span className="tabular-nums">{frames.length} tầng</span>
      </div>

      {frames.length === 0 ? (
        <Alert variant="info">
          <AlertDescription>
            Ngăn xếp đệ quy trống — toàn bộ lời gọi hàm đã giải phóng khỏi RAM.
          </AlertDescription>
        </Alert>
      ) : (
        <div className="flex flex-col-reverse gap-2">
          <AnimatePresence initial={false}>
            {frames.map((frame, idx) => {
              const isActive = idx === activeFrameIndex;
              return (
                <motion.div
                  key={`${frame.fn}-${idx}`}
                  initial={{ opacity: 0, y: -8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                  className={cn(
                    'flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 font-mono text-xs transition-colors',
                    isActive
                      ? 'border-accent-teal bg-[#0a1d17] text-foreground'
                      : 'border-border bg-card text-muted-foreground'
                  )}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="text-[10px] text-muted-foreground tabular-nums">
                      {formatStackAddr(idx)}
                    </span>
                    <div className="min-w-0">
                      <div className={cn('font-bold', isActive ? 'text-accent-teal' : 'text-foreground')}>
                        {frame.fn}
                      </div>
                      <div className="text-[11px] font-normal text-muted-foreground">
                        {frame.status}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {isActive && (
                      <span className="rounded bg-primary px-1.5 py-0.5 text-[10px] font-bold text-primary-foreground">
                        ĐỈNH
                      </span>
                    )}
                    {frame.returnValue !== null && frame.returnValue !== undefined && (
                      <Badge variant="success" className="font-mono tabular-nums">
                        return {frame.returnValue}
                      </Badge>
                    )}
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
}
