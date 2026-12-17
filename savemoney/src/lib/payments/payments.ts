import "server-only";

import { Prisma, type Payment, type Plan, type PrismaClient, type Subscription } from "@prisma/client";

import { getPaymentProvider, type PaymentProviderId } from "./provider";

/**
 * Domain langganan: tagihan QRIS manual dan persetujuan admin.
 *
 * Aturan D1: tanpa `$transaction`. Semua langkah yang harus "hanya sekali"
 * memakai update bersyarat (`updateMany` dengan `where` status) atau batasan
 * unik di database (referenceCode, Subscription.paymentId), sehingga aman
 * diulang saat klik ganda atau retry.
 */

export const PAYMENT_TTL_MINUTES = 30;
export const PENDING_PAYMENT_LIMIT = 5;
export const UNIQUE_CODE_MIN = 101;
export const UNIQUE_CODE_MAX = 999;

export const PAYMENT_STATUS = {
  pending: "PENDING",
  paid: "PAID",
  rejected: "REJECTED",
  expired: "EXPIRED",
  canceled: "CANCELED",
} as const;

export const SUBSCRIPTION_STATUS = {
  active: "ACTIVE",
  expired: "EXPIRED",
} as const;

const DAY_MS = 24 * 60 * 60 * 1000;
const REFERENCE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const REFERENCE_RANDOM_LENGTH = 4;
const REFERENCE_MAX_ATTEMPTS = 8;

/* -------------------------------------------------------------------------- */
/* Fungsi murni                                                               */
/* -------------------------------------------------------------------------- */

/** Total tagihan = harga paket + kode unik. */
export function computePaymentAmount(priceRupiah: number, uniqueCode: number): number {
  if (!Number.isInteger(priceRupiah) || priceRupiah <= 0) {
    throw new Error("Harga paket harus bilangan bulat rupiah positif.");
  }
  if (!Number.isInteger(uniqueCode) || uniqueCode < UNIQUE_CODE_MIN || uniqueCode > UNIQUE_CODE_MAX) {
    throw new Error(`Kode unik harus antara ${UNIQUE_CODE_MIN} dan ${UNIQUE_CODE_MAX}.`);
  }
  return priceRupiah + uniqueCode;
}

/**
 * Pilih kode unik 3 digit (101-999) yang totalnya belum dipakai tagihan PENDING
 * lain. `random` disuntikkan agar tes deterministik. Mengembalikan `null` bila
 * seluruh 899 kemungkinan sudah terpakai.
 */
export function pickUniqueCode(
  priceRupiah: number,
  takenAmounts: Iterable<number>,
  random: () => number = Math.random,
): number | null {
  const taken = new Set(takenAmounts);
  const available: number[] = [];
  for (let code = UNIQUE_CODE_MIN; code <= UNIQUE_CODE_MAX; code += 1) {
    if (!taken.has(priceRupiah + code)) available.push(code);
  }
  if (available.length === 0) return null;
  const roll = random();
  const safeRoll = Number.isFinite(roll) ? Math.min(Math.max(roll, 0), 0.999999999) : 0;
  return available[Math.floor(safeRoll * available.length)];
}

/** Tanggal WIB (UTC+7) dalam format YYYYMMDD untuk kode referensi. */
export function referenceDateStamp(now: Date): string {
  const wib = new Date(now.getTime() + 7 * 60 * 60 * 1000);
  const year = wib.getUTCFullYear();
  const month = String(wib.getUTCMonth() + 1).padStart(2, "0");
  const day = String(wib.getUTCDate()).padStart(2, "0");
  return `${year}${month}${day}`;
}

/** Kode referensi tagihan: `SUB-YYYYMMDD-XXXX` (alfabet tanpa I/O/0/1). */
export function generateReferenceCode(now: Date, random: () => number = Math.random): string {
  let suffix = "";
  for (let i = 0; i < REFERENCE_RANDOM_LENGTH; i += 1) {
    const roll = random();
    const safeRoll = Number.isFinite(roll) ? Math.min(Math.max(roll, 0), 0.999999999) : 0;
    suffix += REFERENCE_ALPHABET[Math.floor(safeRoll * REFERENCE_ALPHABET.length)];
  }
  return `SUB-${referenceDateStamp(now)}-${suffix}`;
}

export function computeExpiresAt(now: Date, minutes: number = PAYMENT_TTL_MINUTES): Date {
  return new Date(now.getTime() + minutes * 60 * 1000);
}

/**
 * Periode langganan yang diberikan satu pembayaran. Bila pengguna masih punya
 * langganan aktif (`currentEndsAt > now`), periode baru menyambung dari
 * `currentEndsAt`; bila tidak, mulai dari `now`.
 */
export function computeGrantPeriod(
  durationDays: number,
  currentEndsAt: Date | null,
  now: Date,
): { startsAt: Date; endsAt: Date; extended: boolean } {
  if (!Number.isInteger(durationDays) || durationDays <= 0) {
    throw new Error("Durasi paket harus bilangan bulat hari positif.");
  }
  const stillActive = currentEndsAt !== null && currentEndsAt.getTime() > now.getTime();
  const startsAt = stillActive ? currentEndsAt : now;
  return {
    startsAt,
    endsAt: new Date(startsAt.getTime() + durationDays * DAY_MS),
    extended: stillActive,
  };
}

export function isPaymentExpired(payment: { status: string; expiresAt: Date }, now: Date): boolean {
  return payment.status === PAYMENT_STATUS.pending && payment.expiresAt.getTime() <= now.getTime();
}

export function isSubscriptionActive(endsAt: Date, now: Date): boolean {
  return endsAt.getTime() > now.getTime();
}

function isUniqueViolation(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}

/* -------------------------------------------------------------------------- */
/* Operasi database (tanpa $transaction)                                      */
/* -------------------------------------------------------------------------- */

/** Tandai tagihan PENDING yang sudah lewat `expiresAt` sebagai EXPIRED. */
export async function expireStalePayments(
  prisma: PrismaClient,
  now: Date,
  userId?: string,
): Promise<number> {
  const result = await prisma.payment.updateMany({
    where: {
      status: PAYMENT_STATUS.pending,
      expiresAt: { lte: now },
      ...(userId ? { userId } : {}),
    },
    data: { status: PAYMENT_STATUS.expired },
  });
  return result.count;
}

export type CreatePaymentParams = {
  userId: string;
  planCode: string;
  now?: Date;
  providerId?: PaymentProviderId;
  random?: () => number;
};

export type CreatePaymentOutcome =
  | { ok: true; payment: Payment }
  | { ok: false; reason: "PLAN_NOT_FOUND" | "PENDING_LIMIT" | "NO_UNIQUE_CODE" | "REFERENCE_EXHAUSTED" };

/**
 * Buat tagihan PENDING baru: nominal = harga paket + kode unik yang tidak
 * bentrok dengan tagihan PENDING lain, QRIS dinamis dari provider, kedaluwarsa
 * 30 menit. Aman diulang: kode referensi yang bentrok dicoba ulang, kode unik
 * yang bentrok (balapan) membatalkan baris sendiri lalu mencoba lagi.
 */
export async function createPayment(
  prisma: PrismaClient,
  params: CreatePaymentParams,
): Promise<CreatePaymentOutcome> {
  const now = params.now ?? new Date();
  const random = params.random ?? Math.random;

  // Tagihan kedaluwarsa tidak boleh ikut mengunci kode unik atau kuota PENDING.
  await expireStalePayments(prisma, now, params.userId);

  const plan = await prisma.plan.findUnique({ where: { code: params.planCode } });
  if (!plan || !plan.active) return { ok: false, reason: "PLAN_NOT_FOUND" };

  const pendingCount = await prisma.payment.count({
    where: { userId: params.userId, status: PAYMENT_STATUS.pending },
  });
  if (pendingCount >= PENDING_PAYMENT_LIMIT) return { ok: false, reason: "PENDING_LIMIT" };

  const provider = getPaymentProvider(params.providerId);

  for (let attempt = 0; attempt < REFERENCE_MAX_ATTEMPTS; attempt += 1) {
    const takenRows = await prisma.payment.findMany({
      where: {
        status: PAYMENT_STATUS.pending,
        amountRupiah: {
          gte: plan.priceRupiah + UNIQUE_CODE_MIN,
          lte: plan.priceRupiah + UNIQUE_CODE_MAX,
        },
      },
      select: { amountRupiah: true },
    });
    const uniqueCode = pickUniqueCode(
      plan.priceRupiah,
      takenRows.map((row) => row.amountRupiah),
      random,
    );
    if (uniqueCode === null) return { ok: false, reason: "NO_UNIQUE_CODE" };

    const amountRupiah = computePaymentAmount(plan.priceRupiah, uniqueCode);
    const referenceCode = generateReferenceCode(now, random);
    const expiresAt = computeExpiresAt(now);

    const created = await provider.createPayment({
      referenceCode,
      amountRupiah,
      planCode: plan.code,
      planName: plan.name,
      expiresAt,
    });

    let payment: Payment;
    try {
      payment = await prisma.payment.create({
        data: {
          userId: params.userId,
          planId: plan.id,
          referenceCode,
          uniqueCode,
          amountRupiah,
          // Snapshot harga & durasi paket saat tagihan dibuat; perubahan Plan
          // setelah ini tidak mengubah tagihan lama.
          planPriceRupiah: plan.priceRupiah,
          planDurationDays: plan.durationDays,
          status: PAYMENT_STATUS.pending,
          qrisPayload: created.qrisPayload,
          expiresAt,
        },
      });
    } catch (error) {
      if (isUniqueViolation(error)) continue; // referenceCode bentrok, coba lagi
      throw error;
    }

    // Dua permintaan bersamaan bisa memilih nominal sama; yang kalah dibatalkan.
    const clash = await prisma.payment.findFirst({
      where: {
        status: PAYMENT_STATUS.pending,
        amountRupiah,
        NOT: { id: payment.id },
      },
      select: { id: true },
    });
    if (clash) {
      await prisma.payment.updateMany({
        where: { id: payment.id, status: PAYMENT_STATUS.pending },
        data: { status: PAYMENT_STATUS.canceled, note: "Nominal bentrok dengan tagihan lain; dibuat ulang." },
      });
      continue;
    }

    return { ok: true, payment };
  }

  return { ok: false, reason: "REFERENCE_EXHAUSTED" };
}

export type ApprovePaymentParams = {
  paymentId: string;
  adminEmail: string;
  now?: Date;
};

export type ApprovePaymentResult =
  | { status: "approved"; payment: Payment; subscription: Subscription }
  | { status: "already_granted"; payment: Payment }
  | { status: "expired"; payment: Payment }
  | { status: "not_pending"; payment: Payment }
  | { status: "not_found" };

/**
 * Setujui pembayaran dan berikan periode langganan — idempoten, tanpa transaksi.
 *
 * 1. PENDING → PAID lewat `updateMany` bersyarat (`status: PENDING`); hanya satu
 *    pemanggil yang berhasil mengubah status.
 * 2. Sisipkan Subscription dengan `paymentId` unik, jadi perpanjangan tidak
 *    mungkin terjadi dua kali walau langkah ini diulang.
 * 3. Isi `grantedAt`. Bila langkah 2 gagal di tengah jalan, `grantedAt` tetap
 *    null dan pemanggilan ulang fungsi ini hanya mengulang langkah 2-3.
 *
 * Tagihan PENDING yang sudah lewat `expiresAt` ditandai EXPIRED dan ditolak.
 */
export async function approvePayment(
  prisma: PrismaClient,
  params: ApprovePaymentParams,
): Promise<ApprovePaymentResult> {
  const now = params.now ?? new Date();

  const existing = await prisma.payment.findUnique({
    where: { id: params.paymentId },
    include: { plan: true },
  });
  if (!existing) return { status: "not_found" };
  if (existing.grantedAt) return { status: "already_granted", payment: stripPlan(existing) };

  if (existing.status === PAYMENT_STATUS.pending) {
    if (isPaymentExpired(existing, now)) {
      await prisma.payment.updateMany({
        where: { id: existing.id, status: PAYMENT_STATUS.pending },
        data: { status: PAYMENT_STATUS.expired },
      });
      return { status: "expired", payment: await reloadPayment(prisma, existing.id) };
    }
    await prisma.payment.updateMany({
      where: { id: existing.id, status: PAYMENT_STATUS.pending },
      data: { status: PAYMENT_STATUS.paid, paidAt: now, approvedBy: params.adminEmail },
    });
  }

  const current = await prisma.payment.findUnique({
    where: { id: existing.id },
    include: { plan: true },
  });
  if (!current) return { status: "not_found" };
  if (current.grantedAt) return { status: "already_granted", payment: stripPlan(current) };
  if (current.status !== PAYMENT_STATUS.paid) {
    return { status: "not_pending", payment: stripPlan(current) };
  }

  const latestActive = await prisma.subscription.findFirst({
    where: { userId: current.userId, endsAt: { gt: now } },
    orderBy: { endsAt: "desc" },
    select: { endsAt: true },
  });
  // Pakai durasi yang disepakati saat tagihan dibuat; tagihan lama tanpa
  // snapshot (0) jatuh kembali ke durasi paket saat ini.
  const durationDays = current.planDurationDays > 0 ? current.planDurationDays : current.plan.durationDays;
  const period = computeGrantPeriod(durationDays, latestActive?.endsAt ?? null, now);

  let subscription: Subscription;
  try {
    subscription = await prisma.subscription.create({
      data: {
        userId: current.userId,
        planId: current.planId,
        paymentId: current.id,
        status: SUBSCRIPTION_STATUS.active,
        startsAt: period.startsAt,
        endsAt: period.endsAt,
      },
    });
  } catch (error) {
    if (!isUniqueViolation(error)) throw error;
    // Periode untuk pembayaran ini sudah pernah dibuat (klik ganda / ulangan).
    const payment = await reloadPayment(prisma, current.id);
    if (!payment.grantedAt) {
      await prisma.payment.updateMany({
        where: { id: current.id, grantedAt: null },
        data: { grantedAt: now },
      });
    }
    return { status: "already_granted", payment: await reloadPayment(prisma, current.id) };
  }

  // Langkah 3: tandai sudah diberikan. Gagal di sini aman: ulangi approvePayment,
  // Subscription.paymentId yang unik mencegah perpanjangan kedua.
  await prisma.payment.updateMany({
    where: { id: current.id, grantedAt: null },
    data: { grantedAt: now },
  });

  await prisma.subscription.updateMany({
    where: { userId: current.userId, status: SUBSCRIPTION_STATUS.active, endsAt: { lte: now } },
    data: { status: SUBSCRIPTION_STATUS.expired },
  });

  return {
    status: "approved",
    payment: await reloadPayment(prisma, current.id),
    subscription,
  };
}

async function reloadPayment(prisma: PrismaClient, id: string): Promise<Payment> {
  const payment = await prisma.payment.findUniqueOrThrow({ where: { id } });
  return payment;
}

function stripPlan(payment: Payment & { plan?: unknown }): Payment {
  const copy: Payment & { plan?: unknown } = { ...payment };
  delete copy.plan;
  return copy;
}

/** Langganan aktif pengguna (endsAt paling jauh yang masih berjalan). */
export async function getActiveSubscription(
  prisma: PrismaClient,
  userId: string,
  now: Date = new Date(),
): Promise<Subscription | null> {
  return prisma.subscription.findFirst({
    where: { userId, endsAt: { gt: now } },
    orderBy: { endsAt: "desc" },
  });
}

/** Paket yang tampil di halaman harga, terurut. */
export async function listActivePlans(prisma: PrismaClient): Promise<Plan[]> {
  return prisma.plan.findMany({
    where: { active: true },
    orderBy: [{ sortOrder: "asc" }, { priceRupiah: "asc" }],
  });
}
