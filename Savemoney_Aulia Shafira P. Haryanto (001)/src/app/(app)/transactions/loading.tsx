export default function TransactionsLoading() {
  return (
    <div className="space-y-3" aria-busy="true" aria-live="polite">
      <div className="h-8 w-40 animate-pulse rounded-lg bg-surface-2" />
      <div className="h-24 animate-pulse rounded-2xl bg-surface-2" />
      {[0, 1, 2].map((row) => (
        <div key={row} className="card space-y-2 p-4">
          <div className="h-3 w-24 animate-pulse rounded bg-surface-2" />
          <div className="h-10 animate-pulse rounded-xl bg-surface-2" />
          <div className="h-10 animate-pulse rounded-xl bg-surface-2" />
        </div>
      ))}
      <span className="sr-only">Memuat daftar transaksi…</span>
    </div>
  );
}
