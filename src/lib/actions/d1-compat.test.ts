import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Penjaga kompatibilitas Cloudflare D1/Workers.
 *
 * Tes ini membaca kode sumber (bukan menjalankannya) untuk memastikan pola yang
 * tidak didukung D1/Workers tidak masuk lagi tanpa sengaja:
 * - `$transaction` (D1 tidak punya transaksi interaktif)
 * - `proxy.ts` gaya Next 16 (runtime Node, tidak didukung OpenNext)
 */

const SRC = path.resolve(import.meta.dirname, "../..");

function walk(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else if (/\.(ts|tsx)$/.test(entry.name) && !entry.name.endsWith(".test.ts")) out.push(full);
  }
  return out;
}

/** Buang komentar baris dan blok agar komentar penjelas tidak dianggap kode. */
function stripComments(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split("\n")
    .filter((line) => !line.trimStart().startsWith("//"))
    .join("\n");
}

describe("kompatibilitas D1/Workers", () => {
  const files = walk(SRC);

  it("tidak ada pemakaian prisma.$transaction di kode aplikasi", () => {
    const offenders = files.filter((file) => stripComments(readFileSync(file, "utf8")).includes("$transaction"));
    expect(offenders.map((file) => path.relative(SRC, file))).toEqual([]);
  });

  it("tidak ada penulisan berkas (fs) di kode aplikasi", () => {
    const offenders = files.filter((file) => {
      const code = stripComments(readFileSync(file, "utf8"));
      return /\bwriteFileSync\b|\bcreateWriteStream\b|\bfs\.promises\.writeFile\b/.test(code);
    });
    expect(offenders.map((file) => path.relative(SRC, file))).toEqual([]);
  });

  it("src/proxy.ts sudah dihapus (proteksi lewat layout)", () => {
    expect(() => statSync(path.join(SRC, "proxy.ts"))).toThrow();
  });

  it("layout (app) memakai requireUser sebagai gerbang sesi", () => {
    const layout = readFileSync(path.join(SRC, "app/(app)/layout.tsx"), "utf8");
    expect(layout).toContain("requireUser");
  });
});
