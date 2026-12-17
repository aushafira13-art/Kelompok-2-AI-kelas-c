export default function AppLoading() {
  return (
    <div className="space-y-4" aria-busy="true" aria-live="polite">
      <div className="h-4 w-40 animate-pulse rounded bg-surface-2" />
      <div className="h-7 w-56 animate-pulse rounded bg-surface-2" />
      <div className="h-44 animate-pulse rounded-[1.25rem] bg-surface-2" />
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="h-24 animate-pulse rounded-[1.25rem] bg-surface-2" />
        <div className="h-24 animate-pulse rounded-[1.25rem] bg-surface-2" />
      </div>
      <div className="h-32 animate-pulse rounded-[1.25rem] bg-surface-2" />
      <span className="sr-only">Memuat data…</span>
    </div>
  );
}
