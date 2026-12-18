import { cn } from '@/lib/utils';

export function Skeleton({ className, ...props }) {
  return (
    <div
      data-slot="skeleton"
      aria-hidden="true"
      className={cn('animate-pulse rounded-md bg-secondary/80', className)}
      {...props}
    />
  );
}
