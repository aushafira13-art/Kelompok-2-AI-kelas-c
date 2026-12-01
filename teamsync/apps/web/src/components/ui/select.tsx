import * as React from "react";
import { cn } from "@/lib/utils";

export const Select = React.forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(
  ({ className, children, ...props }, ref) => (
    <select
      ref={ref}
      className={cn(
        "h-11 w-full appearance-none rounded-2xl border border-line bg-surface px-4 text-sm text-ink transition-colors",
        "hover:border-primary-200 focus-visible:border-primary-400 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary-500/15",
        className,
      )}
      {...props}
    >
      {children}
    </select>
  ),
);
Select.displayName = "Select";
