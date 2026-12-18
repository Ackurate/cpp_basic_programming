import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg font-display text-sm font-semibold tracking-tight transition-[color,background-color,border-color,box-shadow,transform] duration-150 cursor-pointer select-none disabled:pointer-events-none disabled:opacity-45 [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4 shrink-0 [&_svg]:shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
  {
    variants: {
      variant: {
        default: 'bg-primary text-primary-foreground hover:bg-[#ff621f] keycap-primary',
        secondary:
          'bg-secondary text-secondary-foreground border border-border-bright hover:bg-accent hover:border-border-bright keycap-surface',
        outline:
          'border border-border-bright bg-card text-foreground hover:bg-accent hover:border-primary/55 keycap-surface',
        ghost: 'text-muted-foreground hover:bg-accent hover:text-foreground',
        destructive:
          'bg-destructive/15 text-[#ff7a93] border border-destructive/45 hover:bg-destructive/25 keycap-surface',
        success:
          'bg-success/15 text-success border border-success/45 hover:bg-success/25 keycap-surface',
        teal:
          'bg-accent-teal/15 text-accent-teal border border-accent-teal/45 hover:bg-accent-teal/25 keycap-surface',
        link: 'font-sans text-accent-teal underline-offset-4 hover:underline',
      },
      size: {
        default: 'min-h-10 px-4 py-2',
        sm: 'min-h-9 rounded-md px-3 text-xs',
        lg: 'min-h-11 rounded-lg px-6 text-base',
        icon: 'size-10',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
);

const Button = React.forwardRef(
  ({ className, variant, size, asChild = false, type = 'button', ...props }, ref) => {
    const Comp = asChild ? Slot : 'button';
    return (
      <Comp
        ref={ref}
        type={asChild ? undefined : type}
        data-slot="button"
        className={cn(buttonVariants({ variant, size, className }))}
        {...props}
      />
    );
  }
);
Button.displayName = 'Button';

export { Button, buttonVariants };
