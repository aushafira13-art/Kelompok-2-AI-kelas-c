import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      aria-hidden="true"
      className={cn("size-9", className)}
      fill="none"
    >
      <rect width="32" height="32" rx="10" fill="#7779E8" />
      <path
        d="M9 12.5h8.5a4.5 4.5 0 0 1 0 9H9"
        stroke="#fff"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <circle cx="22.5" cy="11" r="2.6" fill="#FFE2A8" />
      <circle cx="9" cy="21.5" r="2.2" fill="#A9DDD0" />
    </svg>
  );
}

export function Logo({ className, to = "/" }: { className?: string; to?: string }) {
  return (
    <Link
      to={to}
      className={cn("inline-flex items-center gap-2.5 rounded-xl", className)}
      aria-label="TeamSync home"
    >
      <LogoMark />
      <span className="font-display text-lg font-extrabold tracking-tight text-ink">
        Team<span className="text-primary-500">Sync</span>
      </span>
    </Link>
  );
}
