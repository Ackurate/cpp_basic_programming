import * as React from 'react';
import { cn } from '@/lib/utils';

const Textarea = React.forwardRef(({ className, ...props }, ref) => {
  return (
    <textarea
      ref={ref}
      data-slot="textarea"
      className={cn(
        'flex min-h-28 w-full rounded-lg border border-border bg-surface-recessed px-3.5 py-2.5 text-sm text-foreground shadow-[inset_0_1px_3px_rgba(0,0,0,0.55)] placeholder:text-muted-foreground/70 transition-[border-color,box-shadow] duration-150 hover:border-border-bright focus-visible:outline-none focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-ring/30 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-destructive/25',
        className
      )}
      {...props}
    />
  );
});
Textarea.displayName = 'Textarea';

export { Textarea };
