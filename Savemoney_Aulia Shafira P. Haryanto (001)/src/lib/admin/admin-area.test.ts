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
    for (const file of ["src/lib/actions/admin.ts", "src/lib/actions/plans.ts"]) {
      const source = readFileSync(resolve(root, file), "utf8");
      const actions = source.match(/export async function \w+Action/g) ?? [];
      expect(actions.length, file).toBe(2);
      expect(source.match(/requireAdminAction\(\)/g)?.length, file).toBe(actions.length);
    }
  });

  it("sidebar admin memuat menu Paket, Log, dan AI", () => {
    const nav = readFileSync(resolve(root, "src/components/admin/admin-nav.tsx"), "utf8");
    expect(nav).toContain('href: "/admin/paket"');
    expect(nav).toContain('href: "/admin/log"');
    expect(nav).toContain('href: "/admin/ai"');
    expect(nav).toContain('label: "Paket"');
    expect(nav).toContain('label: "Log"');
    expect(nav).toContain('label: "AI"');
  });

  it("halaman /admin/ai memindahkan kartu AI dari Pengaturan", () => {
    const page = readFileSync(resolve(root, "src/app/admin/ai/page.tsx"), "utf8");
    expect(page).toContain("requireAdminPage");
    expect(page).toContain("AiStatusCard");
    expect(page).toContain("getUsageTodayAll");
    const settings = readFileSync(resolve(root, "src/app/(app)/pengaturan/page.tsx"), "utf8");
    expect(settings).not.toContain("AiStatusCard");
    expect(settings).not.toContain("Status layanan AI");
    expect(settings).not.toContain("Pemakaian AI hari ini");
    expect(settings).not.toContain("getUsageToday");
  });

  it("endpoint kesehatan AI hanya untuk admin yang sudah masuk", () => {
    const route = readFileSync(resolve(root, "src/app/api/ai/health/route.ts"), "utf8");
    expect(route).toContain("getCurrentUser");
    expect(route).toContain("isAdminUser");
    expect(route).toContain("status: 401");
    expect(route).toContain("status: 404");
  });

  it("halaman /langganan hanya memakai paket aktif", () => {
    const page = readFileSync(resolve(root, "src/app/(app)/langganan/page.tsx"), "utf8");
    expect(page).toContain("listActivePlans(prisma)");
    expect(page).not.toContain("findMany({ where: { active: false");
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
