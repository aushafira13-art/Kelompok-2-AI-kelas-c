/**
 * Build Worker untuk Cloudflare dalam satu perintah, aman di Windows.
 *
 * Kenapa tidak cukup `opennextjs-cloudflare build`:
 * - OpenNext menjalankan `next build` dengan `NEXT_PRIVATE_STANDALONE=true`
 *   (lihat @opennextjs/aws/dist/build/buildNextApp.js). Tanpa env itu,
 *   `npm run build` biasa tidak menghasilkan `.next/standalone`.
 * - Setelah `next build`, OpenNext menyalin isi `.next/standalone` dan gagal di
 *   Windows saat membuat symlink (EPERM). Skrip ini menyisipkan
 *   `scripts/fix-standalone-links.mjs` di antara build dan bundling.
 */
import { spawnSync } from "node:child_process";

const env = {
  ...process.env,
  NEXT_PRIVATE_STANDALONE: "true",
  NEXT_PRIVATE_OUTPUT_TRACE_ROOT: process.cwd(),
};

function run(command, args) {
  console.log(`\n[build-worker] ${command} ${args.join(" ")}`);
  const result = spawnSync(command, args, { stdio: "inherit", env, shell: true });
  if (result.status !== 0) process.exit(result.status ?? 1);
}

run("npm", ["run", "build"]);
run("node", ["scripts/fix-standalone-links.mjs"]);
run("npx", ["opennextjs-cloudflare", "build", "--skipBuild"]);

console.log("\n[build-worker] selesai: .open-next/worker.js siap.");
