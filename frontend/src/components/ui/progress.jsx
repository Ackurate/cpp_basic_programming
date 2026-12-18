import { cn } from '@/lib/utils';

export function Progress({
  value = 0,
  segments = 20,
  threshold = null,
  className,
  indicatorClassName,
  label,
}) {
  const clamped = Math.max(0, Math.min(100, Number(value) || 0));
  const activeSegments =
    clamped === 0 ? 0 : Math.max(1, Math.round((clamped / 100) * segments));

  const resolvedTone = indicatorClassName
    ? indicatorClassName
    : clamped >= 100
      ? 'bg-success'
      : 'bg-primary';

  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(clamped)}
      aria-label={label || 'Tiến độ'}
      data-slot="progress"
      className={cn(
        'relative flex h-3 w-full items-center gap-[2px] rounded-md border border-border bg-surface-recessed p-[2px]',
        className
      )}
    >
      {Array.from({ length: segments }).map((_, idx) => {
        const isLit = idx < activeSegments;
        return (
          <span
            key={idx}
            aria-hidden="true"
            className={cn(
              'h-full flex-1 rounded-[1.5px] transition-colors duration-200',
              isLit ? resolvedTone : 'bg-[#1a1f2a]'
            )}
          />
        );
      })}
      {typeof threshold === 'number' && threshold > 0 && threshold < 100 && (
        <span
          aria-hidden="true"
          title={`Ngưỡng mục tiêu ${threshold}%`}
          style={{ left: `${threshold}%` }}
          className="pointer-events-none absolute -top-1 -bottom-1 w-0.5 bg-foreground/85"
        />
      )}
    </div>
  );
}
