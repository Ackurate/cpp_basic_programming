import * as React from 'react';
import { cn } from '@/lib/utils';

function FieldGroup({ className, ...props }) {
  return <div data-slot="field-group" className={cn('flex flex-col gap-4', className)} {...props} />;
}

function Field({ className, ...props }) {
  return (
    <div
      data-slot="field"
      className={cn('group flex flex-col gap-1.5 data-[disabled]:opacity-60', className)}
      {...props}
    />
  );
}

function FieldLabel({ className, ...props }) {
  return (
    <label
      data-slot="field-label"
      className={cn(
        'text-sm font-medium text-foreground group-data-[invalid]:text-destructive cursor-pointer',
        className
      )}
      {...props}
    />
  );
}

function FieldDescription({ className, ...props }) {
  return (
    <p
      data-slot="field-description"
      className={cn('text-xs text-muted-foreground', className)}
      {...props}
    />
  );
}

function FieldError({ className, ...props }) {
  return (
    <p
      data-slot="field-error"
      role="alert"
      className={cn('text-xs font-medium text-destructive', className)}
      {...props}
    />
  );
}

export { FieldGroup, Field, FieldLabel, FieldDescription, FieldError };
