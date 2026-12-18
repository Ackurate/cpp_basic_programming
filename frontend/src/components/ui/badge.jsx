import { cva } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-md border px-2.5 py-0.5 font-mono text-[11px] font-medium whitespace-nowrap shrink-0 transition-colors [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-3.5",
  {
    variants: {
      variant: {
        default: 'border-primary/45 bg-primary/14 text-[#ff7c47]',
        secondary: 'border-border-bright bg-secondary text-secondary-foreground',
        outline: 'border-border-bright bg-surface-recessed/70 text-muted-foreground',
        success: 'border-success/45 bg-success/14 text-success',
        warning: 'border-warning/45 bg-warning/14 text-warning',
        destructive: 'border-destructive/45 bg-destructive/14 text-[#ff7a93]',
        teal: 'border-accent-teal/45 bg-accent-teal/14 text-accent-teal',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  }
);

export function Badge({ className, variant, ...props }) {
  return <span data-slot="badge" className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { badgeVariants };
