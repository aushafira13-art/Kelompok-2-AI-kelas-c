import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";

import { describe, expect, it } from "vitest";

import robots from "@/app/robots";

function collectFiles(dir: string): string[] {
  if (!existsSync(dir)) return [];
  const result: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) result.push(...collectFiles(full));
    else if (/\.(ts|tsx)$/.test(entry)) result.push(full);
  }
  return result;
}

const root = process.cwd();
const adminSources = [
  ...collectFiles(resolve(root, "src/app/admin")),
  ...collectFiles(resolve(root, "src/lib/admin")),
  ...collectFiles(resolve(root, "src/components/admin")),
  resolve(root, "src/lib/actions/admin.ts"),
].filter((file) => !file.endsWith(".test.ts"));

describe("area admin", () => {
  it("robots melarang /admin dan tidak ada sitemap yang memuatnya", () => {
    const result = robots();
    const rules = Array.isArray(result.rules) ? result.rules : [result.rules];
    const disallow = rules.flatMap((rule) => (Array.isArray(rule.disallow) ? rule.disallow : [rule.disallow]));
    expect(disallow).toContain("/admin");
    expect(disallow).toContain("/admin/");
    expect(existsSync(resolve(root, "src/app/sitemap.ts"))).toBe(false);
    expect(existsSync(resolve(root, "src/app/sitemap.xml"))).toBe(false);
    expect(existsSync(resolve(root, "src/app/admin/sitemap.ts"))).toBe(false);
  });

  it("layout admin memakai noindex dan memeriksa admin di server", () => {
    const layout = readFileSync(resolve(root, "src/app/admin/layout.tsx"), "utf8");
    expect(layout).toContain("index: false");
    expect(layout).toContain("follow: false");
    expect(layout).toContain("requireAdminPage");
  });

  it("setiap halaman admin memanggil requireAdminPage", () => {
    const pages = collectFiles(resolve(root, "src/app/admin")).filter((file) =>
      file.endsWith("page.tsx"),
    );
    expect(pages.length).toBeGreaterThanOrEqual(3);
    for (const page of pages) {
      expect(readFileSync(page, "utf8"), page).toContain("requireAdminPage");
    }
  });

  it("setiap aksi admin memanggil requireAdminAction", () => {
    const source = readFileSync(resolve(root, "src/lib/actions/admin.ts"), "utf8");
    const actions = source.match(/export async function \w+Action/g) ?? [];
    expect(actions.length).toBe(2);
    expect(source.match(/requireAdminAction\(\)/g)?.length).toBe(actions.length);
  });

  it("admin tidak pernah membaca tabel data keuangan pengguna", () => {
    const forbidden = [
      "transaction",
      "businessSale",
      "businessProduct",
      "stockMovement",
      "businessExpense",
      "businessCashClose",
      "hppRecipe",
      "businessOrder",
      "eventBudget",
      "debt",
      "budget",
      "income",
      "businessCustomer",
      "businessProfile",
      "category",
      "contact",
      "splitBill",
      "merchantRule",
      "userSettings",
      "usageCounter",
      "passwordHash",
    ];
    for (const file of adminSources) {
      const source = readFileSync(file, "utf8");
      for (const model of forbidden) {
        expect(source, `${file} menyebut ${model}`).not.toMatch(
          new RegExp(`\\.${model}\\b|prisma\\.${model}\\b`),
        );
      }
    }
  });

  it("AppShell hanya merender tautan Panel Admin untuk admin dari server", () => {
    const layout = readFileSync(resolve(root, "src/app/(app)/layout.tsx"), "utf8");
    expect(layout).toContain("isAdminUser(user)");
    expect(layout).toContain("admin={admin}");
    const shell = readFileSync(resolve(root, "src/components/app/app-shell.tsx"), "utf8");
    expect(shell).toContain("admin ? (");
    expect(shell).toContain('href="/admin"');
    expect(shell).toContain("Panel Admin");
  });
});
