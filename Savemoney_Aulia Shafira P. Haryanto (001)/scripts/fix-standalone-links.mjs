/**
 * OpenNext di Windows gagal saat menyalin symlink dari `.next/standalone`
 * (EPERM: operation not permitted, symlink ...). Skrip ini mengganti setiap
 * symlink di `.next/standalone` dengan salinan direktori sungguhan supaya
 * `opennextjs-cloudflare build --skipBuild` bisa berjalan tanpa hak symlink.
 *
 * Jalankan setelah `next build`, sebelum bundling OpenNext.
 */
import fs from "node:fs";
import path from "node:path";

const root = ".next/standalone";
let replaced = 0;

function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    const stat = fs.lstatSync(full);

    if (stat.isSymbolicLink()) {
      const target = fs.readlinkSync(full);
      const resolved = path.resolve(path.dirname(full), target);
      fs.rmSync(full, { recursive: true, force: true });
      fs.cpSync(resolved, full, { recursive: true, dereference: true });
      replaced += 1;
      console.log(`[fix-standalone-links] ${full} -> copy of ${resolved}`);
      continue;
    }

    if (stat.isDirectory()) walk(full);
  }
}

if (fs.existsSync(root)) {
  walk(root);
  console.log(`[fix-standalone-links] ${replaced} symlink diganti salinan.`);
} else {
  console.log("[fix-standalone-links] .next/standalone tidak ada, dilewati.");
}
