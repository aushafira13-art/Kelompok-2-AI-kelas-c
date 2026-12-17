import { cn } from "@/lib/utils";

export function Logo({ size = 36, className }: { size?: number; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-[30%] bg-gradient-to-br from-brand to-brand-strong text-white shadow-sm",
        className,
      )}
      style={{ width: size, height: size }}
    >
      <svg viewBox="0 0 24 24" width={size * 0.6} height={size * 0.6} fill="none">
        <path
          d="M4.5 15.5 9 11l3.2 3.2L19.5 7"
          stroke="currentColor"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M14.5 7h5v5"
          stroke="currentColor"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="6" cy="19" r="1.4" fill="currentColor" opacity="0.7" />
      </svg>
    </span>
  );
}

export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn("flex items-center gap-2", className)}>
      <Logo size={32} />
      <span className="text-[17px] font-bold tracking-tight text-ink">
        Save<span className="text-brand-strong dark:text-brand">money</span>
      </span>
    </span>
  );
}
