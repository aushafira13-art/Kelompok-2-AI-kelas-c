"use server";

import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { DEFAULT_CATEGORIES } from "@/lib/categories";
import { hashPassword, verifyPasswordDetailed } from "@/lib/auth/password";
import {
  clearSessionCookie,
  setSessionCookie,
  signSessionToken,
} from "@/lib/auth/session";
import { rateLimit } from "@/lib/rate-limit";
import { fieldErrorsFrom, loginSchema, registerSchema } from "@/lib/validation";

export type AuthFormState = {
  error?: string;
  fieldErrors?: Record<string, string>;
  values?: { name?: string; email?: string };
} | null;

const GENERIC_LOGIN_ERROR = "Email atau password salah. Coba periksa lagi, ya.";

export async function registerAction(
  _prevState: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const raw = {
    name: String(formData.get("name") ?? ""),
    email: String(formData.get("email") ?? ""),
    password: String(formData.get("password") ?? ""),
    confirmPassword: String(formData.get("confirmPassword") ?? ""),
  };

  const parsed = registerSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      fieldErrors: fieldErrorsFrom(parsed.error),
      values: { name: raw.name, email: raw.email },
    };
  }

  const { name, email, password } = parsed.data;
  const limit = await rateLimit(`register:${email}`, { limit: 5, windowMs: 10 * 60_000 });
  if (!limit.ok) {
    return {
      error: "Terlalu banyak percobaan pendaftaran. Coba lagi beberapa menit lagi.",
      values: { name, email },
    };
  }

  const existing = await prisma.user.findUnique({ where: { email }, select: { id: true } });
  if (existing) {
    return {
      error: "Email ini sudah terdaftar. Coba masuk dengan email tersebut.",
      values: { name, email },
    };
  }

  const passwordHash = await hashPassword(password);

  // D1 tidak mendukung transaksi interaktif. Urutan tulis: user dulu, lalu
  // settings dan kategori; kalau langkah berikutnya gagal, user yatim dihapus
  // sebagai kompensasi (lihat `lib/actions/idempotent.ts`).
  const created = await prisma.user.create({
    data: { name, email, passwordHash },
    select: { id: true },
  });

  try {
    await prisma.userSettings.create({ data: { userId: created.id } });
    await prisma.category.createMany({
      data: DEFAULT_CATEGORIES.map((category) => ({
        userId: created.id,
        slug: category.slug,
        name: category.name,
        icon: category.icon,
        color: category.color,
        sortOrder: category.sortOrder,
      })),
    });
  } catch (error) {
    await prisma.user.delete({ where: { id: created.id } }).catch(() => undefined);
    throw error;
  }

  const user = created;

  await setSessionCookie(await signSessionToken(user.id));
  redirect("/onboarding");
}

export async function loginAction(
  _prevState: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const raw = {
    email: String(formData.get("email") ?? ""),
    password: String(formData.get("password") ?? ""),
  };

  const parsed = loginSchema.safeParse(raw);
  if (!parsed.success) {
    return { fieldErrors: fieldErrorsFrom(parsed.error), values: { email: raw.email } };
  }

  const { email, password } = parsed.data;
  const limit = await rateLimit(`login:${email}`, { limit: 8, windowMs: 10 * 60_000 });
  if (!limit.ok) {
    const minutes = Math.max(1, Math.ceil(limit.retryAfterMs / 60_000));
    return {
      error: `Terlalu banyak percobaan masuk. Coba lagi dalam ${minutes} menit.`,
      values: { email },
    };
  }

  const user = await prisma.user.findUnique({
    where: { email },
    select: { id: true, passwordHash: true, onboardedAt: true },
  });

  // Tetap jalankan perbandingan hash walau user tidak ada, agar waktu respons
  // tidak membocorkan email mana yang terdaftar.
  const dummyHash =
    "pbkdf2$100000$isgVO6EuZPslCFtR0umvvQ==$z8hd6+tvxI/Z5U0zVNShtNiBk68Ewo5lqQQydOBRg/Q=";
  const check = await verifyPasswordDetailed(password, user?.passwordHash ?? dummyHash);

  if (!user || !check.valid) {
    return { error: GENERIC_LOGIN_ERROR, values: { email } };
  }

  // Hash bcrypt lama (dari seed/SQLite) di-upgrade ke PBKDF2 sekali, saat login
  // berhasil. Tidak perlu migrasi skema: kolomnya tetap string.
  if (check.needsRehash) {
    await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash: await hashPassword(password) },
    });
  }

  await setSessionCookie(await signSessionToken(user.id));

  const nextParam = String(formData.get("next") ?? "");
  const safeNext =
    nextParam.startsWith("/") && !nextParam.startsWith("//") ? nextParam : null;
  const destination = !user.onboardedAt ? "/onboarding" : (safeNext ?? "/dashboard");
  redirect(destination);
}

export async function logoutAction(): Promise<void> {
  await clearSessionCookie();
  redirect("/");
}
