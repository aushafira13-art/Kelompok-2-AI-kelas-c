import type { Metadata } from "next";
import { requireOnboardedUser } from "@/lib/auth/current-user";
import { getProducts, getRecentMovements } from "@/lib/queries/business";
import { formatDateID } from "@/lib/date";
import { formatRupiah } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { AdjustStockForm, RestockForm } from "@/components/business/stock-forms";

export const metadata: Metadata = { title: "Stok" };

const REASON_LABELS: Record<string, string> = {
  sale: "Penjualan",
  cancel: "Pembatalan",
  restock: "Isi ulang",
  adjust: "Koreksi",
  waste: "Rusak/hilang",
};

export default async function StokPage() {
  const user = await requireOnboardedUser();
  const [products, movements] = await Promise.all([getProducts(user.id), getRecentMovements(user.id, 30)]);
  const tracked = products.filter((product) => product.trackStock);

  return (
    <div className="space-y-4">
      <header>
        <h1 className="text-xl font-bold text-ink">Stok</h1>
        <p className="mt-0.5 text-xs text-muted">
          Stok dihitung dari buku mutasi, bukan angka yang diketik ulang. Semua perubahan berjejak.
        </p>
      </header>

      {tracked.length === 0 ? (
        <div className="card p-4">
          <p className="text-sm font-medium text-ink">Belum ada barang yang dilacak</p>
          <p className="mt-1 text-xs text-muted">
            Aktifkan &ldquo;Lacak stok&rdquo; di halaman Produk supaya jumlahnya dihitung otomatis.
          </p>
        </div>
      ) : (
        <section className="card p-4">
          <h2 className="text-sm font-semibold text-ink">Posisi stok</h2>
          <ul className="mt-2 divide-y divide-line">
            {tracked.map((product) => (
              <li key={product.id} className="flex items-center justify-between gap-2 py-2">
                <div className="min-w-0">
                  <p className="truncate text-sm text-ink">{product.name}</p>
                  <p className="text-[11px] text-muted">Min. {product.minStock} {product.unit}</p>
                </div>
                <div className="text-right">
                  <p
                    className={
                      product.stock <= product.minStock
                        ? "text-sm font-bold text-danger"
                        : "text-sm font-bold text-ink"
                    }
                  >
                    {product.stock} {product.unit}
                  </p>
                  {product.stock <= product.minStock ? <Badge tone="danger">Menipis</Badge> : null}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="card p-4">
        <h2 className="text-sm font-semibold text-ink">Isi ulang</h2>
        <p className="mt-0.5 text-[11px] text-muted">Barang datang dari supplier atau belanja pasar.</p>
        <div className="mt-3">
          <RestockForm products={tracked} />
        </div>
      </section>

      <section className="card p-4">
        <h2 className="text-sm font-semibold text-ink">Koreksi stok</h2>
        <p className="mt-0.5 text-[11px] text-muted">
          Untuk barang rusak, tumpah, atau hitungan yang tidak cocok. Tulis selisihnya, bukan stok akhir.
        </p>
        <div className="mt-3">
          <AdjustStockForm products={tracked} />
        </div>
      </section>

      <section className="card p-4">
        <h2 className="text-sm font-semibold text-ink">Mutasi terakhir</h2>
        {movements.length === 0 ? (
          <p className="mt-2 text-xs text-muted">Belum ada mutasi stok.</p>
        ) : (
          <ul className="mt-2 divide-y divide-line">
            {movements.map((movement) => (
              <li key={movement.id} className="flex items-center justify-between gap-2 py-1.5 text-xs">
                <div className="min-w-0">
                  <p className="truncate text-ink">{movement.product?.name ?? "Barang dihapus"}</p>
                  <p className="text-[11px] text-muted">
                    {REASON_LABELS[movement.reason] ?? movement.reason} ·{" "}
                    {formatDateID(movement.createdAt, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                  </p>
                </div>
                <div className="text-right">
                  <p className={movement.delta >= 0 ? "font-semibold text-ink" : "font-semibold text-danger"}>
                    {movement.delta > 0 ? "+" : ""}
                    {movement.delta}
                  </p>
                  {movement.note ? <p className="text-[10px] text-muted">{movement.note}</p> : null}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <p className="text-[11px] text-muted">
        Nilai persediaan tercatat: {formatRupiah(tracked.reduce((sum, product) => sum + product.stock * product.cost, 0))}
      </p>
    </div>
  );
}
