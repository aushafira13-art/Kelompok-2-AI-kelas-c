import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

type Tone = "brand" | "neutral" | "warning" | "danger" | "success";

const tones: Record<Tone, string> = {
  brand: "bg-brand-soft text-brand-strong dark:text-brand",
  neutral: "bg-surface-2 text-muted",
  warning: "bg-accent-soft text-[#8a5a00] dark:text-accent",
  danger: "bg-danger-soft text-danger",
  success: "bg-brand-soft text-brand-strong dark:text-brand",
};

export function Badge({
  tone = "neutral",
  className,
  ...props
}: HTMLAttributes<HTMLSpanElement> & { tone?: Tone }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold leading-none",
        tones[tone],
        className,
      )}
      {...props}
    />
  );
}
