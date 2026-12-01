import { cn } from "@/lib/utils";

const palette = [
  "bg-lavender-soft text-primary-700",
  "bg-mint-soft text-emerald-700",
  "bg-peach-soft text-amber-700",
  "bg-primary-100 text-primary-700",
];

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export function Avatar({
  name,
  src,
  size = "md",
  className,
}: {
  name: string;
  src?: string | null;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const sizes = { sm: "size-7 text-[11px]", md: "size-9 text-xs", lg: "size-12 text-sm" };
  const tone = palette[(name.charCodeAt(0) || 0) % palette.length];

  if (src) {
    return (
      <img
        src={src}
        alt={name}
        className={cn("shrink-0 rounded-full object-cover", sizes[size], className)}
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      className={cn(
        "flex shrink-0 items-center justify-center rounded-full font-semibold",
        sizes[size],
        tone,
        className,
      )}
    >
      {initials(name) || "?"}
    </span>
  );
}
