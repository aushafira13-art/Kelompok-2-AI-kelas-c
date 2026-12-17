/**
 * Terapkan `.wrangler/seed-demo.sql` ke D1.
 *
 * Default: D1 lokal (`--local`), aman dijalankan tanpa akun Cloudflare.
 * Untuk D1 jarak jauh wajib menyebut `--remote --allow-remote`; tanpa flag
 * `--allow-remote` skrip ini menolak, supaya seed demo tidak menimpa data
 * produksi karena salah ketik atau kebiasaan menyalin perintah.
 *
 * Contoh:
 *   node scripts/seed-d1.mjs                            # D1 lokal
 *   node scripts/seed-d1.mjs --remote --allow-remote    # sengaja ke remote
 */
import { spawnSync } from "node:child_process";

const args = process.argv.slice(2);
const wantsRemote = args.includes("--remote");
const allowRemote = args.includes("--allow-remote");

if (wantsRemote && !allowRemote) {
  console.error(
    [
      "Ditolak: seed ke D1 remote butuh flag --allow-remote.",
      "Perintah ini menghapus lalu mengisi ulang tabel di database tujuan.",
      "Kalau memang ingin menimpa D1 remote, jalankan:",
      "  node scripts/seed-d1.mjs --remote --allow-remote",
    ].join("\n"),
  );
  process.exit(1);
}

const mode = wantsRemote ? "--remote" : "--local";
const command = "npx";
const commandArgs = [
  "wrangler",
  "d1",
  "execute",
  "savemoney-db",
  mode,
  "--file=.wrangler/seed-demo.sql",
];

console.log(`[seed-d1] target: D1 ${wantsRemote ? "REMOTE" : "lokal"}`);
const result = spawnSync(command, commandArgs, { stdio: "inherit", shell: true });
process.exit(result.status ?? 1);
