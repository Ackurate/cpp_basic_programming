import { motion, useReducedMotion } from 'framer-motion';
import { cn } from '@/lib/utils';

const LED_STYLES = {
  primary: 'bg-primary shadow-[0_1px_6px_rgba(255,77,0,0.65)]',
  teal: 'bg-accent-teal shadow-[0_1px_6px_rgba(0,229,160,0.6)]',
  copper: 'bg-accent-copper shadow-[0_1px_6px_rgba(229,169,59,0.6)]',
};

export function TerminalPane({
  title,
  moduleCode,
  icon: Icon,
  status,
  actions,
  children,
  className,
  bodyClassName,
  as: Component = 'section',
  scanOnMount = true,
  chamfered = true,
  accent = 'primary',
}) {
  const prefersReducedMotion = useReducedMotion();
  const ledClass = LED_STYLES[accent] || LED_STYLES.primary;

  const innerContent = (
    <div
      className={cn(
        'relative flex h-full w-full flex-col bg-card text-card-foreground overflow-hidden',
        chamfered ? 'chamfer-inner' : 'rounded-xl'
      )}
    >
      {scanOnMount && !prefersReducedMotion && (
        <motion.div
          aria-hidden="true"
          initial={{ scaleX: 0, opacity: 0.95 }}
          animate={{ scaleX: 1, opacity: 0 }}
          transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
          className={cn(
            'pointer-events-none absolute inset-x-0 top-0 z-10 h-px origin-left',
            accent === 'teal' ? 'bg-accent-teal' : 'bg-primary'
          )}
        />
      )}

      {(title || moduleCode || status || actions) && (
        <div className="flex min-h-10 flex-wrap items-center justify-between gap-2 border-b border-border bg-[#0f1218] px-3.5 py-2 sm:px-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <span
              className={cn('size-2 shrink-0 rounded-[2px]', ledClass)}
              aria-hidden="true"
            />
            {moduleCode && (
              <span
                className="shrink-0 whitespace-nowrap rounded-[3px] border border-border-bright bg-surface-recessed px-1.5 py-0.5 font-mono text-[10px] font-semibold tracking-wider text-foreground"
                translate="no"
              >
                {moduleCode}
              </span>
            )}
            {Icon && (
              <Icon
                className={cn(
                  'size-3.5 shrink-0',
                  accent === 'teal' ? 'text-accent-teal' : 'text-primary'
                )}
                aria-hidden="true"
              />
            )}
            {title && (
              <span
                className="truncate font-mono text-xs font-medium text-muted-foreground"
                translate="no"
              >
                {title}
              </span>
            )}
            {status && <div className="flex shrink-0 items-center">{status}</div>}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
            {!actions && (
              <svg
                width="16"
                height="10"
                viewBox="0 0 16 10"
                fill="none"
                aria-hidden="true"
                className="hidden sm:block text-border-bright"
              >
                <rect x="0" y="2" width="2" height="6" fill="currentColor" />
                <rect x="5" y="0" width="2" height="10" fill="currentColor" />
                <rect x="10" y="3" width="2" height="4" fill="currentColor" />
                <rect x="14" y="1" width="2" height="8" fill="currentColor" />
              </svg>
            )}
          </div>
        </div>
      )}

      <div className={cn('p-4 sm:p-5', bodyClassName)}>{children}</div>
    </div>
  );

  if (!chamfered) {
    return (
      <Component
        className={cn(
          'relative rounded-xl border border-border bg-card text-card-foreground overflow-hidden',
          className
        )}
      >
        {innerContent}
      </Component>
    );
  }

  return (
    <Component
      className={cn(
        'relative p-px bg-border transition-colors duration-200 hover:bg-border-bright chamfer-shell',
        className
      )}
    >
      {innerContent}
    </Component>
  );
}
