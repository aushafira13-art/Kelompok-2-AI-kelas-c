/**
 * Seed data demo Savemoney.
 *
 * Jalankan:
 *   npm run db:seed                        # kondisi "aman"
 *   npm run db:seed -- --scenario=kuning   # proyeksi habis di akhir bulan
 *   npm run db:seed -- --scenario=merah    # uang habis sebelum akhir bulan
 *   SEED_SCENARIO=merah npm run db:seed    # lewat env
 *   npm run db:seed -- --usaha=laundry   # jenis usaha: warung|laundry|makanan|lainnya
 *
 * Akun demo: demo@savemoney.id / demo1234
 * Data dibuat ~100 hari ke belakang supaya deteksi tagihan rutin (kos, pulsa)
 * punya minimal dua bulan riwayat.
 */
import { PrismaClient } from "@prisma/client";

/**
 * Hash password demo dengan PBKDF2-HMAC-SHA256 (WebCrypto), format yang sama
 * dengan `src/lib/auth/password.ts`. Sengaja tidak memakai bcrypt: hash bcrypt
 * hanya bisa diverifikasi lewat jalur lambat yang ada di Workers.
 */
const PBKDF2_ITERATIONS = 100_000;

async function hashPassword(password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt, iterations: PBKDF2_ITERATIONS, hash: "SHA-256" },
    key,
    256,
  );
  const toBase64 = (bytes) => Buffer.from(bytes).toString("base64");
  return `pbkdf2$${PBKDF2_ITERATIONS}$${toBase64(salt)}$${toBase64(new Uint8Array(bits))}`;
}

const prisma = new PrismaClient();

const WIB_OFFSET = 7 * 60 * 60 * 1000;

const CATEGORIES = [
  { slug: "makan", name: "Makan", icon: "🍜", color: "#f97316", sortOrder: 1 },
  { slug: "transport", name: "Transport", icon: "🛵", color: "#3b82f6", sortOrder: 2 },
  { slug: "kos", name: "Kos/Tempat tinggal", icon: "🏠", color: "#8b5cf6", sortOrder: 3 },
  { slug: "pulsa", name: "Pulsa/Data", icon: "📶", color: "#06b6d4", sortOrder: 4 },
  { slug: "kuliah", name: "Kuliah", icon: "🎓", color: "#6366f1", sortOrder: 5 },
  { slug: "hiburan", name: "Hiburan", icon: "🎮", color: "#ec4899", sortOrder: 6 },
  { slug: "belanja", name: "Belanja", icon: "🛍️", color: "#14b8a6", sortOrder: 7 },
  { slug: "kesehatan", name: "Kesehatan", icon: "💊", color: "#ef4444", sortOrder: 8 },
  { slug: "sosial", name: "Sosial", icon: "🤝", color: "#eab308", sortOrder: 9 },
  { slug: "usaha", name: "Usaha", icon: "💼", color: "#0f9d76", sortOrder: 10 },
  { slug: "lainnya", name: "Lainnya", icon: "📦", color: "#64748b", sortOrder: 11 },
];

const now = new Date();
const wibNow = new Date(now.getTime() + WIB_OFFSET);
const YEAR = wibNow.getUTCFullYear();
const MONTH = wibNow.getUTCMonth();
const TODAY = wibNow.getUTCDate();
const DAYS_IN_MONTH = new Date(Date.UTC(YEAR, MONTH + 1, 0)).getUTCDate();
const DAYS_LEFT = DAYS_IN_MONTH - TODAY + 1;

/** Jam WIB -> Date UTC pada bulan berjalan. */
function dayAt(day, hour = 12, minute = 0) {
  return new Date(Date.UTC(YEAR, MONTH, day, hour, minute) - WIB_OFFSET);
}

/** Tanggal `offset` hari lalu (jam WIB), aman untuk pergantian bulan. */
function daysAgoAt(offset, hour = 12) {
  return new Date(Date.UTC(YEAR, MONTH, TODAY - offset, hour) - WIB_OFFSET);
}

function wibDate(date) {
  return new Date(date.getTime() + WIB_OFFSET);
}

function roundTo(value, step) {
  return Math.max(step, Math.round(value / step) * step);
}

/** RNG deterministik agar kondisi demo stabil setiap seed. */
function mulberry32(seed) {
  let a = seed;
  return function random() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const SCENARIOS = {
  aman: {
    seed: 11,
    dailyBurn: 34_000,
    extraIncome: 200_000,
    budgetScale: 1.6,
    extraNote: "Freelance desain",
    summary: "Proyeksi cukup sampai akhir bulan (aman).",
  },
  kuning: {
    seed: 22,
    dailyBurn: 52_000,
    extraIncome: 0,
    budgetScale: 1.35,
    extraNote: null,
    summary: "Proyeksi habis dalam 5 hari terakhir bulan (peringatan kuning).",
  },
  merah: {
    seed: 33,
    dailyBurn: 68_000,
    extraIncome: 0,
    budgetScale: 1.2,
    extraNote: null,
    summary: "Uang habis sebelum akhir bulan + anggaran makan terlampaui (merah).",
  },
};

/**
 * Akun demo. Satu akun per peran supaya semua alur bisa dicoba tanpa mendaftar:
 * mahasiswa (fitur personal + anggaran acara) dan tiga jenis usaha (warung,
 * laundry, makanan/pre-order). Semua memakai kata sandi `demo1234`.
 */
const ACCOUNTS = {
  demo: { email: "demo@savemoney.id", name: "Budi Santoso", mode: "mahasiswa", businessType: "lainnya" },
  mahasiswa: {
    email: "mahasiswa@savemoney.id",
    name: "Budi Santoso",
    mode: "mahasiswa",
    businessType: "lainnya",
  },
  warung: { email: "warung@savemoney.id", name: "Bu Sari", mode: "pedagang", businessType: "warung" },
  laundry: { email: "laundry@savemoney.id", name: "Bu Sari", mode: "pedagang", businessType: "laundry" },
  makanan: { email: "makanan@savemoney.id", name: "Bu Sari", mode: "pedagang", businessType: "makanan" },
};

function parseAccount(argv) {
  const fromFlag =
    argv.find((arg) => arg.startsWith("--akun=")) ?? argv.find((arg) => arg.startsWith("--account="));
  if (fromFlag) return fromFlag.split("=")[1];
  const index = argv.findIndex((arg) => arg === "--akun" || arg === "--account");
  if (index >= 0 && argv[index + 1]) return argv[index + 1];
  return process.env.SEED_ACCOUNT ?? "demo";
}

function parseScenario(argv) {
  const fromFlag = argv.find((arg) => arg.startsWith("--scenario="));
  if (fromFlag) return fromFlag.split("=")[1];
  const index = argv.indexOf("--scenario");
  if (index >= 0 && argv[index + 1]) return argv[index + 1];
  return process.env.SEED_SCENARIO ?? "aman";
}

const scenarioName = parseScenario(process.argv.slice(2));
const accountName = parseAccount(process.argv.slice(2));
const account = ACCOUNTS[accountName];
if (!account) {
  console.error(`Akun demo "${accountName}" tidak dikenal.`);
  console.error(`Pilihan: ${Object.keys(ACCOUNTS).join(", ")}`);
  process.exit(1);
}
const businessType =
  account.mode === "pedagang" ? account.businessType : parseBusinessType(process.argv.slice(2));
const scenario = SCENARIOS[scenarioName];
if (!scenario) {
  console.error(`Kondisi demo "${scenarioName}" tidak dikenal.`);
  console.error(`Pilihan: ${Object.keys(SCENARIOS).join(", ")}`);
  process.exit(1);
}

/** Kategori pengeluaran harian; kos & pulsa sengaja terpisah sebagai tagihan rutin. */
const DAILY_CATEGORIES = [
  { slug: "makan", weight: 46 },
  { slug: "transport", weight: 18 },
  { slug: "hiburan", weight: 12 },
  { slug: "belanja", weight: 10 },
  { slug: "kuliah", weight: 7 },
  { slug: "kesehatan", weight: 4 },
  { slug: "sosial", weight: 3 },
];

const MERCHANTS = {
  makan: ["Warung Bu Tini", "Ayam geprek", "Kantin kampus", "Bakso Pak Kumis", "Kopi Kenangan", "Warteg"],
  transport: ["Ojek online", "Parkir kampus", "Angkot", "Bensin"],
  hiburan: ["Spotify", "Bioskop", "Steam", "Nongkrong"],
  belanja: ["Indomaret", "Alfamart", "Shopee", "Minimarket"],
  kuliah: ["Fotokopi", "Buku referensi", "Print tugas", "Seminar"],
  kesehatan: ["Apotek", "Vitamin", "Klinik kampus"],
  sosial: ["Patungan kado", "Iuran kelas", "Traktir teman"],
};

const NOTES = {
  makan: ["Makan siang", "Makan malam", "Sarapan", "Jajan"],
  transport: ["Ke kampus", "Pulang kampus", "Jalan-jalan"],
  hiburan: ["Langganan", "Nonton", "Main game"],
  belanja: ["Belanja bulanan", "Kebutuhan harian"],
  kuliah: ["Print tugas", "Beli buku"],
  kesehatan: ["Obat", "Vitamin"],
  sosial: ["Ulang tahun teman", "Iuran"],
};

function pickWeighted(random, items) {
  const total = items.reduce((sum, item) => sum + item.weight, 0);
  let target = random() * total;
  for (const item of items) {
    target -= item.weight;
    if (target <= 0) return item;
  }
  return items[items.length - 1];
}

function pick(random, list) {
  return list[Math.floor(random() * list.length)];
}

function generateHistory(random) {
  const rows = [];
  const historyDays = 100;

  for (let offset = historyDays; offset >= 0; offset -= 1) {
    const date = daysAgoAt(offset);
    const wib = wibDate(date);
    const dayOfMonth = wib.getUTCDate();
    const dow = wib.getUTCDay();

    // Tagihan rutin: kos tanggal 10, pulsa tanggal 3 (setiap bulan).
    if (dayOfMonth === 10) {
      rows.push({
        amount: 900_000,
        slug: "kos",
        source: "manual",
        date,
        merchant: "Kos Melati",
        note: "Sewa kos bulanan",
      });
    }
    if (dayOfMonth === 3) {
      rows.push({
        amount: 50_000,
        slug: "pulsa",
        source: "manual",
        date,
        merchant: "Telkomsel",
        note: "Paket data 25GB",
      });
    }

    // 8% hari kosong supaya pola tidak terlalu rapi.
    if (random() < 0.08) continue;

    const weekendBoost = dow === 0 || dow === 6 ? 1.25 : 1;
    const daily = roundTo(scenario.dailyBurn * weekendBoost * (0.72 + random() * 0.56), 1_000);

    const parts = random() < 0.35 ? 3 : random() < 0.7 ? 2 : 1;
    let remaining = daily;
    for (let part = 0; part < parts; part += 1) {
      const isLast = part === parts - 1;
      const share = isLast ? remaining : Math.round((remaining / (parts - part)) * (0.7 + random() * 0.6));
      const amount = roundTo(Math.min(share, remaining), 1_000);
      remaining -= amount;
      if (amount <= 0) continue;

      const category = pickWeighted(random, DAILY_CATEGORIES);
      rows.push({
        amount,
        slug: category.slug,
        source: pick(random, ["quick", "manual", "manual", "voice", "receipt"]),
        date: new Date(date.getTime() + part * 37 * 60_000),
        merchant: pick(random, MERCHANTS[category.slug]),
        note: pick(random, NOTES[category.slug]),
      });
      if (remaining <= 0) break;
    }
  }

  return rows;
}

function currentMonthRows(rows) {
  return rows.filter((row) => {
    const wib = wibDate(row.date);
    return wib.getUTCFullYear() === YEAR && wib.getUTCMonth() === MONTH;
  });
}

async function main() {
  const random = mulberry32(scenario.seed);
  const rows = generateHistory(random);
  const monthRows = currentMonthRows(rows);
  const monthSpent = monthRows.reduce((sum, row) => sum + row.amount, 0);
  const makanSpent = monthRows
    .filter((row) => row.slug === "makan")
    .reduce((sum, row) => sum + row.amount, 0);

  const burn = scenario.dailyBurn;
  const scheduledLeft = TODAY <= 10 ? 900_000 : 0;
  const extraIncome = scenario.extraIncome;

  let monthlyIncome;
  if (scenarioName === "aman") {
    monthlyIncome = monthSpent + burn * (DAYS_LEFT + 5) + scheduledLeft;
  } else if (scenarioName === "kuning") {
    // Target: habis 2 hari sebelum akhir bulan, tapi tidak lebih awal dari hari ini.
    const targetRunOut = Math.max(TODAY, DAYS_IN_MONTH - 2);
    monthlyIncome = monthSpent + burn * (targetRunOut - TODAY + 0.5);
  } else {
    monthlyIncome = monthSpent + Math.round(burn * 0.6);
  }
  monthlyIncome = Math.max(500_000, roundTo(monthlyIncome, 50_000));

  const passwordHash = await hashPassword("demo1234");
  const existing = await prisma.user.findUnique({
    where: { email: account.email },
    select: { id: true },
  });
  if (existing) {
    await prisma.user.delete({ where: { id: existing.id } });
  }

  const user = await prisma.user.create({
    data: {
      email: account.email,
      name: account.name,
      passwordHash,
      monthlyIncome,
      incomeDay: 1,
      mode: account.mode,
      businessType: account.businessType,
      onboardedAt: new Date(),
      settings: {
        create: { aiConsent: false, smallExpenseReminder: true, reminderTime: "20:00" },
      },
      categories: { create: CATEGORIES },
    },
    include: { categories: true },
  });

  const categoryId = new Map(user.categories.map((category) => [category.slug, category.id]));

  await prisma.income.create({
    data: {
      userId: user.id,
      amount: monthlyIncome,
      label: "Uang saku",
      date: dayAt(1, 8),
      isRecurring: true,
    },
  });

  if (extraIncome > 0) {
    await prisma.income.create({
      data: {
        userId: user.id,
        amount: extraIncome,
        label: scenario.extraNote ?? "Pemasukan tambahan",
        date: dayAt(Math.min(5, TODAY), 19),
        isRecurring: false,
      },
    });
  }

  await prisma.transaction.createMany({
    data: rows.map((row) => ({
      userId: user.id,
      categoryId: categoryId.get(row.slug) ?? null,
      amount: row.amount,
      type: "personal",
      source: row.source,
      date: row.date,
      merchant: row.merchant,
      note: row.note,
    })),
  });

  const spentBySlug = new Map();
  for (const row of monthRows) {
    spentBySlug.set(row.slug, (spentBySlug.get(row.slug) ?? 0) + row.amount);
  }

  const period = `${YEAR}-${String(MONTH + 1).padStart(2, "0")}`;
  const budgetFor = (slug) => {
    const spent = spentBySlug.get(slug) ?? 0;
    if (slug === "kos") return 900_000;
    if (scenarioName === "merah" && slug === "makan") return roundTo(Math.max(50_000, spent * 0.6), 50_000);
    return roundTo(Math.max(100_000, spent * scenario.budgetScale), 50_000);
  };
  const budgets = ["makan", "transport", "kos", "hiburan"].map((slug) => [slug, budgetFor(slug)]);
  for (const [slug, amount] of budgets) {
    const id = categoryId.get(slug);
    if (!id) continue;
    await prisma.budget.create({
      data: { userId: user.id, categoryId: id, period, amount },
    });
  }

  // ── Fase 6: anggaran acara contoh (mode mahasiswa) ─────────────────────────
  await prisma.eventBudget.create({
    data: {
      userId: user.id,
      name: "Seminar Karier Bisdig",
      eventType: "Seminar",
      participants: 100,
      reservePercent: 10,
      components: {
        create: [
          { name: "Konsumsi peserta", kind: "per_person", amount: 25_000, sortOrder: 0 },
          { name: "Sertifikat & name tag", kind: "per_person", amount: 5_000, sortOrder: 1 },
          { name: "Sewa aula", kind: "fixed", amount: 1_500_000, sortOrder: 2 },
          { name: "Sound & proyektor", kind: "fixed", amount: 700_000, sortOrder: 3 },
          { name: "Honor pembicara", kind: "fixed", amount: 1_000_000, sortOrder: 4 },
        ],
      },
    },
  });

  await prisma.eventBudget.create({
    data: {
      userId: user.id,
      name: "Buka Bersama Himpunan",
      eventType: "Buka bersama",
      participants: 50,
      reservePercent: 10,
      components: {
        create: [
          { name: "Paket makan", kind: "per_person", amount: 35_000, sortOrder: 0 },
          { name: "Takjil & minum", kind: "per_person", amount: 10_000, sortOrder: 1 },
          { name: "Sewa tempat", kind: "fixed", amount: 500_000, sortOrder: 2 },
        ],
      },
    },
  });

  const rules = [
    ["bakso pak kumis", "Bakso Pak Kumis", "makan"],
    ["kopi kenangan", "Kopi Kenangan", "makan"],
    ["indomaret", "Indomaret", "belanja"],
    ["ojek online", "Ojek online", "transport"],
  ];
  for (const [key, label, slug] of rules) {
    const id = categoryId.get(slug);
    if (!id) continue;
    await prisma.merchantRule.create({
      data: { userId: user.id, merchantKey: key, merchantLabel: label, categoryId: id },
    });
  }

  // ── Fase 4: kontak, split bill, utang-piutang ──────────────────────────────
  const daysAgo = (days) => new Date(Date.now() - days * 24 * 60 * 60 * 1000);

  const contactRows = [
    ["Dinda", "6281234567890", "Teman kampus"],
    ["Bagas", "6281298765432", "Anak Bisdig"],
    ["Rani", "6285712345678", null],
    ["Fikri", "6281387654321", "Teman kos"],
  ];
  const contactId = new Map();
  for (const [name, phone, note] of contactRows) {
    const contact = await prisma.contact.create({ data: { userId: user.id, name, phone, note } });
    contactId.set(name, contact.id);
  }

  // 1. Bagi rata + pajak 10% + service 5% (2 hari lalu, sebagian sudah bayar).
  const sate = await prisma.splitBill.create({
    data: {
      userId: user.id,
      title: "Makan malam Sate Pak Kumis",
      date: daysAgo(2),
      splitMode: "equal",
      subtotal: 240_000,
      taxPercent: 10,
      servicePercent: 5,
      taxAmount: 24_000,
      serviceAmount: 12_000,
      totalAmount: 276_000,
      note: "4 porsi + es teh",
      participants: {
        create: [
          { name: user.name, isHost: true, shareAmount: 69_000, sortOrder: 0 },
          { contactId: contactId.get("Dinda"), name: "Dinda", shareAmount: 69_000, sortOrder: 1 },
          { contactId: contactId.get("Bagas"), name: "Bagas", shareAmount: 69_000, sortOrder: 2 },
          { contactId: contactId.get("Rani"), name: "Rani", shareAmount: 69_000, sortOrder: 3 },
        ],
      },
    },
    include: { participants: true },
  });

  for (const participant of sate.participants.filter((row) => !row.isHost)) {
    const payments =
      participant.name === "Dinda"
        ? { create: { amount: 69_000, paidAt: daysAgo(1), note: "Transfer BCA" } }
        : participant.name === "Bagas"
          ? { create: { amount: 30_000, paidAt: daysAgo(1), note: "Dicicil dulu" } }
          : undefined;
    await prisma.debt.create({
      data: {
        userId: user.id,
        contactId: participant.contactId,
        contactName: participant.name,
        direction: "owed_to_me",
        amount: participant.shareAmount,
        description: sate.title,
        splitBillId: sate.id,
        splitParticipantId: participant.id,
        payments,
      },
    });
  }

  // 2. Per item: tiket dibagi 3 orang, popcorn dibagi 4 orang.
  const nonton = await prisma.splitBill.create({
    data: {
      userId: user.id,
      title: "Nonton bareng",
      date: daysAgo(5),
      splitMode: "items",
      subtotal: 225_000,
      taxPercent: 0,
      servicePercent: 0,
      taxAmount: 0,
      serviceAmount: 0,
      totalAmount: 225_000,
      participants: {
        create: [
          { name: user.name, isHost: true, shareAmount: 71_250, sortOrder: 0 },
          { contactId: contactId.get("Dinda"), name: "Dinda", shareAmount: 71_250, sortOrder: 1 },
          { contactId: contactId.get("Bagas"), name: "Bagas", shareAmount: 71_250, sortOrder: 2 },
          { contactId: contactId.get("Rani"), name: "Rani", shareAmount: 11_250, sortOrder: 3 },
        ],
      },
    },
    include: { participants: { orderBy: { sortOrder: "asc" } } },
  });

  const byName = new Map(nonton.participants.map((row) => [row.name, row.id]));
  const tiket = await prisma.splitItem.create({
    data: { splitBillId: nonton.id, name: "Tiket bioskop", amount: 180_000, sortOrder: 0 },
  });
  await prisma.splitItemShare.createMany({
    data: [user.name, "Dinda", "Bagas"].map((name) => ({ itemId: tiket.id, participantId: byName.get(name) })),
  });
  const popcorn = await prisma.splitItem.create({
    data: { splitBillId: nonton.id, name: "Popcorn + minum", amount: 45_000, sortOrder: 1 },
  });
  await prisma.splitItemShare.createMany({
    data: [user.name, "Dinda", "Bagas", "Rani"].map((name) => ({
      itemId: popcorn.id,
      participantId: byName.get(name),
    })),
  });

  for (const participant of nonton.participants.filter((row) => !row.isHost)) {
    await prisma.debt.create({
      data: {
        userId: user.id,
        contactId: participant.contactId,
        contactName: participant.name,
        direction: "owed_to_me",
        amount: participant.shareAmount,
        description: nonton.title,
        splitBillId: nonton.id,
        splitParticipantId: participant.id,
      },
    });
  }

  // 3. Tagihan lama (9 hari) supaya penanda H+7 muncul saat halaman dibuka.
  const kado = await prisma.splitBill.create({
    data: {
      userId: user.id,
      title: "Patungan kado ulang tahun",
      date: daysAgo(9),
      splitMode: "equal",
      subtotal: 300_000,
      taxPercent: 0,
      servicePercent: 0,
      taxAmount: 0,
      serviceAmount: 0,
      totalAmount: 300_000,
      participants: {
        create: [
          { name: user.name, isHost: true, shareAmount: 75_000, sortOrder: 0 },
          { contactId: contactId.get("Dinda"), name: "Dinda", shareAmount: 75_000, sortOrder: 1 },
          { contactId: contactId.get("Rani"), name: "Rani", shareAmount: 75_000, sortOrder: 2 },
          { contactId: contactId.get("Fikri"), name: "Fikri", shareAmount: 75_000, sortOrder: 3 },
        ],
      },
    },
    include: { participants: true },
  });

  for (const participant of kado.participants.filter((row) => !row.isHost)) {
    await prisma.debt.create({
      data: {
        userId: user.id,
        contactId: participant.contactId,
        contactName: participant.name,
        direction: "owed_to_me",
        amount: participant.shareAmount,
        description: kado.title,
        splitBillId: kado.id,
        splitParticipantId: participant.id,
      },
    });
  }

  // 4. Utang manual di luar split bill.
  await prisma.debt.create({
    data: {
      userId: user.id,
      contactId: contactId.get("Fikri"),
      contactName: "Fikri",
      direction: "i_owe",
      amount: 150_000,
      description: "Tiket konser",
      dueDate: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000),
    },
  });
  await prisma.debt.create({
    data: {
      userId: user.id,
      contactId: contactId.get("Rani"),
      contactName: "Rani",
      direction: "owed_to_me",
      amount: 50_000,
      description: "Titip beli buku",
    },
  });

  // Info pembayaran demo supaya ringkasan tagihan langsung lengkap.
  await prisma.userSettings.update({
    where: { userId: user.id },
    data: {
      paymentInfo: JSON.stringify({
        bankName: "BCA",
        accountNumber: "1234567890",
        accountHolder: "Budi Santoso",
        ewalletName: "GoPay",
        ewalletNumber: "081234567890",
      }),
    },
  });

  const remaining = monthlyIncome + extraIncome - monthSpent;
  if (account.mode === "pedagang") {
    await seedBusiness(user, random, businessType);
  }

  console.log(`Seed selesai — akun: ${accountName} (${account.mode}) · kondisi: ${scenarioName.toUpperCase()}`);
  console.log(`Akun demo: ${account.email} / demo1234`);
  console.log(`${rows.length} transaksi (100 hari), pengeluaran bulan ini Rp ${monthSpent.toLocaleString("id-ID")}`);
  console.log(`Uang saku Rp ${monthlyIncome.toLocaleString("id-ID")} · sisa Rp ${remaining.toLocaleString("id-ID")}`);
  console.log(`Anggaran makan Rp ${budgets[0][1].toLocaleString("id-ID")} · terpakai Rp ${makanSpent.toLocaleString("id-ID")}`);
  console.log(scenario.summary);
}

main()
  .catch((error) => {
    console.error("Seed gagal:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

/**
 * Seed modul Usaha. Jenis usaha dipilih lewat --usaha=warung|laundry|makanan|lainnya.
 * Data 12 hari terakhir: produk, pelanggan, penjualan + pembayaran, mutasi stok,
 * pengeluaran, dan satu tutup kasir.
 */
const BUSINESS_SEEDS = {
  warung: {
    name: "Warung Bu Sari",
    products: [
      { name: "Beras 1 kg", kind: "product", price: 13_000, cost: 11_000, unit: "kg", trackStock: true, minStock: 10 },
      { name: "Minyak goreng 1 L", kind: "product", price: 18_000, cost: 15_000, unit: "botol", trackStock: true, minStock: 6 },
      { name: "Telur 1 kg", kind: "product", price: 28_000, cost: 24_000, unit: "kg", trackStock: true, minStock: 5 },
      { name: "Gula 1 kg", kind: "product", price: 16_000, cost: 13_500, unit: "kg", trackStock: true, minStock: 5 },
      { name: "Kopi sachet", kind: "product", price: 3_000, cost: 2_000, unit: "pcs", trackStock: true, minStock: 20 },
      { name: "Air mineral 600 ml", kind: "product", price: 5_000, cost: 3_500, unit: "botol", trackStock: true, minStock: 12 },
      { name: "Mi instan", kind: "product", price: 3_500, cost: 2_900, unit: "bungkus", trackStock: true, minStock: 24 },
      { name: "Sabun mandi", kind: "product", price: 6_000, cost: 4_500, unit: "pcs", trackStock: true, minStock: 8 },
    ],
    customers: [
      { name: "Bu Sri", phone: "081234567801", note: "Langganan beras" },
      { name: "Pak Joko", phone: "081234567802", note: "" },
      { name: "Dinda", phone: "081234567803", note: "Kasbon mingguan" },
      { name: "Rani", phone: "", note: "" },
    ],
    expenseCategories: ["Belanja stok", "Listrik & air", "Transport", "Lainnya"],
  },
  laundry: {
    name: "Laundry Kilat Aul",
    products: [
      { name: "Cuci kering", kind: "service", price: 7_000, cost: 2_500, unit: "kg", trackStock: false, minStock: 0 },
      { name: "Setrika saja", kind: "service", price: 5_000, cost: 1_800, unit: "kg", trackStock: false, minStock: 0 },
      { name: "Cuci setrika", kind: "service", price: 10_000, cost: 3_500, unit: "kg", trackStock: false, minStock: 0 },
      { name: "Express 1 hari", kind: "service", price: 15_000, cost: 5_000, unit: "kg", trackStock: false, minStock: 0 },
      { name: "Deterjen 500 ml", kind: "product", price: 15_000, cost: 11_000, unit: "botol", trackStock: true, minStock: 4 },
    ],
    customers: [
      { name: "Kak Nisa", phone: "081234567811", note: "Ambil sore" },
      { name: "Pak Hendra", phone: "081234567812", note: "" },
      { name: "Bu Wati", phone: "081234567813", note: "Selalu express" },
      { name: "Fikri", phone: "", note: "" },
    ],
    expenseCategories: ["Deterjen & pewangi", "Listrik & air", "Gaji karyawan", "Lainnya"],
  },
  makanan: {
    name: "Dapur Aul",
    products: [
      { name: "Nasi ayam geprek", kind: "menu", price: 18_000, cost: 11_000, unit: "porsi", trackStock: false, minStock: 0 },
      { name: "Nasi telur", kind: "menu", price: 12_000, cost: 7_000, unit: "porsi", trackStock: false, minStock: 0 },
      { name: "Mie goreng", kind: "menu", price: 15_000, cost: 8_000, unit: "porsi", trackStock: false, minStock: 0 },
      { name: "Es teh manis", kind: "menu", price: 5_000, cost: 1_500, unit: "gelas", trackStock: false, minStock: 0 },
      { name: "Air mineral", kind: "menu", price: 4_000, cost: 2_500, unit: "botol", trackStock: false, minStock: 0 },
      { name: "Telur ayam 1 kg", kind: "product", price: 28_000, cost: 24_000, unit: "kg", trackStock: true, minStock: 5 },
    ],
    customers: [
      { name: "Mas Bagas", phone: "081234567821", note: "Pesan antar" },
      { name: "Kak Dinda", phone: "081234567822", note: "" },
      { name: "Pak RT", phone: "081234567823", note: "Pesanan rapat" },
      { name: "Rani", phone: "", note: "" },
    ],
    expenseCategories: ["Bahan baku", "Gas & listrik", "Kemasan", "Lainnya"],
  },
  lainnya: {
    name: "Aul Print & ATK",
    products: [
      { name: "Fotokopi hitam putih", kind: "service", price: 500, cost: 200, unit: "lembar", trackStock: false, minStock: 0 },
      { name: "Cetak warna A4", kind: "service", price: 3_000, cost: 1_200, unit: "lembar", trackStock: false, minStock: 0 },
      { name: "Jilid spiral", kind: "service", price: 8_000, cost: 3_500, unit: "buku", trackStock: false, minStock: 0 },
      { name: "Pulpen standard", kind: "product", price: 4_000, cost: 2_800, unit: "pcs", trackStock: true, minStock: 10 },
      { name: "Kertas A4 1 rim", kind: "product", price: 55_000, cost: 48_000, unit: "rim", trackStock: true, minStock: 3 },
    ],
    customers: [
      { name: "Kak Sari", phone: "081234567831", note: "Mahasiswa" },
      { name: "Pak Guru Budi", phone: "081234567832", note: "Fotokopi soal" },
      { name: "Rani", phone: "081234567833", note: "" },
      { name: "Dinda", phone: "", note: "" },
    ],
    expenseCategories: ["Kertas & tinta", "Listrik", "Transport", "Lainnya"],
  },
};

const BUSINESS_PREFIX = { warung: "WRG", laundry: "LDY", makanan: "MKN", lainnya: "USH" };

function parseBusinessType(argv) {
  const fromFlag =
    argv.find((arg) => arg.startsWith("--usaha=")) ?? argv.find((arg) => arg.startsWith("--business="));
  if (fromFlag) return fromFlag.split("=")[1];
  const index = argv.findIndex((arg) => arg === "--usaha" || arg === "--business");
  if (index >= 0 && argv[index + 1]) return argv[index + 1];
  return process.env.SEED_BUSINESS ?? "warung";
}

async function seedBusiness(user, random, businessType) {
  const seed = BUSINESS_SEEDS[businessType] ?? BUSINESS_SEEDS.warung;
  const type = BUSINESS_SEEDS[businessType] ? businessType : "warung";
  const prefix = BUSINESS_PREFIX[type];

  await prisma.user.update({
    where: { id: user.id },
    data: { businessType: type },
  });

  await prisma.businessProfile.create({
    data: {
      userId: user.id,
      name: seed.name,
      contact: "081234567890",
      address: "Jl. Melati No. 12, Bandung",
      bankName: "BCA",
      accountNumber: "1234567890",
      accountHolder: "Budi Santoso",
      qrisLabel: `QRIS ${seed.name}`,
    },
  });

  const products = [];
  for (const item of seed.products) {
    products.push(await prisma.businessProduct.create({ data: { userId: user.id, ...item } }));
  }

  for (const product of products.filter((row) => row.trackStock)) {
    await prisma.stockMovement.create({
      data: {
        userId: user.id,
        productId: product.id,
        delta: product.minStock * 3 + 10,
        reason: "restock",
        refId: "seed-opening",
        unitCost: product.cost,
        note: "Stok awal",
      },
    });
  }

  const customers = [];
  for (const item of seed.customers) {
    customers.push(await prisma.businessCustomer.create({ data: { userId: user.id, ...item } }));
  }

  const sequence = new Map();
  const dayKeyOf = (date) => {
    const wib = new Date(date.getTime() + WIB_OFFSET);
    return `${wib.getUTCFullYear()}${String(wib.getUTCMonth() + 1).padStart(2, "0")}${String(wib.getUTCDate()).padStart(2, "0")}`;
  };

  for (let offset = 11; offset >= 0; offset -= 1) {
    const count = 2 + Math.floor(random() * 3);
    for (let n = 0; n < count; n += 1) {
      const date = daysAgoAt(offset, 8 + Math.floor(random() * 10));
      const key = dayKeyOf(date);
      const seq = (sequence.get(key) ?? 0) + 1;
      sequence.set(key, seq);
      const code = `${prefix}-${key}-${String(seq).padStart(3, "0")}`;

      const picks = 1 + Math.floor(random() * 3);
      const chosen = new Set();
      const lines = [];
      while (chosen.size < Math.min(picks, products.length)) {
        chosen.add(Math.floor(random() * products.length));
      }
      for (const index of chosen) {
        const product = products[index];
        const qty = type === "laundry" ? 1 + Math.floor(random() * 4) : 1 + Math.floor(random() * 3);
        lines.push({
          product,
          qty,
          price: product.price,
          cost: product.cost,
          total: product.price * qty,
        });
      }

      const subtotal = lines.reduce((sum, line) => sum + line.total, 0);
      const costTotal = lines.reduce((sum, line) => sum + line.cost * line.qty, 0);
      const roll = random();
      const method = roll < 0.55 ? "cash" : roll < 0.85 ? "qris" : "kasbon";
      const customer = customers[Math.floor(random() * customers.length)];
      const paidAmount = method === "kasbon" ? (random() < 0.4 ? Math.round(subtotal / 2) : 0) : subtotal;
      const status = paidAmount >= subtotal ? "paid" : paidAmount > 0 ? "partial" : "unpaid";

      const orderStatus =
        type !== "laundry" ? null : offset <= 1 ? "received" : offset <= 3 ? "processing" : "ready";

      const sale = await prisma.businessSale.create({
        data: {
          userId: user.id,
          code,
          date,
          customerId: random() < 0.6 ? customer.id : null,
          customerName: customer.name,
          subtotal,
          discountType: "rp",
          discountValue: 0,
          discountAmount: 0,
          total: subtotal,
          costTotal,
          paidAmount,
          paymentMethod: method,
          status,
          orderStatus,
          dueAt: type === "laundry" ? new Date(date.getTime() + 2 * 24 * 60 * 60 * 1000) : null,
          items: {
            create: lines.map((line) => ({
              productId: line.product.id,
              name: line.product.name,
              unit: line.product.unit,
              qty: line.qty,
              price: line.price,
              cost: line.cost,
              total: line.total,
            })),
          },
          payments:
            paidAmount > 0
              ? { create: [{ amount: paidAmount, method: method === "kasbon" ? "cash" : method, paidAt: date }] }
              : undefined,
        },
      });

      for (const line of lines) {
        if (!line.product.trackStock) continue;
        await prisma.stockMovement.create({
          data: {
            userId: user.id,
            productId: line.product.id,
            delta: -line.qty,
            reason: "sale",
            refType: "sale",
            refId: sale.id,
            unitCost: line.cost,
          },
        });
      }
    }
  }

  for (let n = 0; n < 6; n += 1) {
    const category = seed.expenseCategories[Math.floor(random() * seed.expenseCategories.length)];
    await prisma.businessExpense.create({
      data: {
        userId: user.id,
        category,
        amount: roundTo(15_000 + random() * 85_000, 5_000),
        date: daysAgoAt(Math.floor(random() * 12), 10),
        note: null,
      },
    });
  }

  const todayStart = new Date(Date.UTC(YEAR, MONTH, TODAY, 0, 0) - WIB_OFFSET);
  const todayEnd = new Date(Date.UTC(YEAR, MONTH, TODAY, 23, 59) - WIB_OFFSET);
  const cashPayments = await prisma.businessSalePayment.findMany({
    where: { method: "cash", paidAt: { gte: todayStart, lte: todayEnd }, sale: { userId: user.id } },
    select: { amount: true },
  });
  const todayExpenses = await prisma.businessExpense.findMany({
    where: { userId: user.id, date: { gte: todayStart, lte: todayEnd } },
    select: { amount: true },
  });
  const expectedCash =
    cashPayments.reduce((sum, row) => sum + row.amount, 0) -
    todayExpenses.reduce((sum, row) => sum + row.amount, 0);
  if (expectedCash > 0) {
    await prisma.businessCashClose.create({
      data: {
        userId: user.id,
        day: new Date(Date.now() + WIB_OFFSET).toISOString().slice(0, 10),
        expectedCash,
        countedCash: expectedCash - 5_000,
        difference: -5_000,
        note: "Contoh selisih kecil saat hitung laci",
      },
    });
  }

  console.log(`Usaha demo: ${seed.name} (${type}) - ${products.length} barang, ${customers.length} pelanggan`);
}
