import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Format angka rupiah: 1250000 -> "Rp 1.250.000" */
export function formatRupiah(value: number, opts: { withSymbol?: boolean } = {}) {
  const { withSymbol = true } = opts;
  const rounded = Math.round(Number.isFinite(value) ? value : 0);
  const sign = rounded < 0 ? "-" : "";
  const digits = new Intl.NumberFormat("id-ID", {
    maximumFractionDigits: 0,
  }).format(Math.abs(rounded));
  return `${sign}${withSymbol ? "Rp " : ""}${digits}`;
}

/** Format ringkas untuk kartu: 1250000 -> "Rp 1,25 jt" */
export function formatRupiahShort(value: number) {
  const abs = Math.abs(value);
  const sign = value < 0 ? "-" : "";
  if (abs >= 1_000_000_000) return `${sign}Rp ${trimDecimal(abs / 1_000_000_000)} M`;
  if (abs >= 1_000_000) return `${sign}Rp ${trimDecimal(abs / 1_000_000)} jt`;
  if (abs >= 1_000) return `${sign}Rp ${trimDecimal(abs / 1_000)} rb`;
  return formatRupiah(value);
}

function trimDecimal(n: number) {
  return new Intl.NumberFormat("id-ID", { maximumFractionDigits: 1 }).format(n);
}

export function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}
