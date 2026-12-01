import * as React from "react";
import { cn } from "@/lib/utils";

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, type = "text", ...props }, ref) => (
    <input
      ref={ref}
      type={type}
      className={cn(
        "h-11 w-full rounded-2xl border border-line bg-surface px-4 text-sm text-ink shadow-[inset_0_1px_2px_rgba(37,39,67,0.03)] transition-colors placeholder:text-ink-muted/70",
        "hover:border-primary-200 focus-visible:border-primary-400 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary-500/15",
        "aria-[invalid=true]:border-rose-400 aria-[invalid=true]:ring-4 aria-[invalid=true]:ring-rose-200/50",
        "disabled:cursor-not-allowed disabled:bg-canvas disabled:opacity-70",
        className,
      )}
      {...props}
    />
  ),
);
Input.displayName = "Input";

export const Label = React.forwardRef<HTMLLabelElement, React.LabelHTMLAttributes<HTMLLabelElement>>(
  ({ className, ...props }, ref) => (
    <label
      ref={ref}
      className={cn("text-sm font-medium text-ink-soft", className)}
      {...props}
    />
  ),
);
Label.displayName = "Label";

export function FieldError({ id, message }: { id?: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} role="alert" className="text-sm font-medium text-rose-600">
      {message}
    </p>
  );
}
