"use server";

import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { requireOnboardedUser } from "@/lib/auth/current-user";
import { contactSchema, type ContactInput } from "@/lib/splitbill/validation";
import { fieldErrorsFrom } from "@/lib/validation";

export type ContactFormState = {
  error?: string;
  fieldErrors?: Record<string, string>;
  saved?: boolean;
  id?: string;
} | null;

function parseContact(formData: FormData): { ok: true; data: ContactInput } | { ok: false; fieldErrors: Record<string, string> } {
  const parsed = contactSchema.safeParse({
    name: String(formData.get("name") ?? ""),
    phone: String(formData.get("phone") ?? ""),
    note: String(formData.get("note") ?? ""),
  });
  if (!parsed.success) return { ok: false, fieldErrors: fieldErrorsFrom(parsed.error) };
  return { ok: true, data: parsed.data };
}

function isDuplicate(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}

export async function createContactAction(
  _prevState: ContactFormState,
  formData: FormData,
): Promise<ContactFormState> {
  const user = await requireOnboardedUser();
  const parsed = parseContact(formData);
  if (!parsed.ok) return { fieldErrors: parsed.fieldErrors };

  try {
    const contact = await prisma.contact.create({
      data: {
        userId: user.id,
        name: parsed.data.name,
        phone: parsed.data.phone,
        note: parsed.data.note,
      },
      select: { id: true },
    });
    revalidatePath("/kontak");
    revalidatePath("/split-bill/new");
    return { saved: true, id: contact.id };
  } catch (error) {
    if (isDuplicate(error)) return { error: "Nama itu sudah ada di daftar kontak." };
    console.error("[kontak] gagal menambah", error);
    return { error: "Gagal menyimpan kontak. Coba lagi." };
  }
}

export async function updateContactAction(
  _prevState: ContactFormState,
  formData: FormData,
): Promise<ContactFormState> {
  const user = await requireOnboardedUser();
  const id = String(formData.get("id") ?? "");
  if (!id) return { error: "Kontak tidak dikenal." };

  const parsed = parseContact(formData);
  if (!parsed.ok) return { fieldErrors: parsed.fieldErrors };

  try {
    const result = await prisma.contact.updateMany({
      where: { id, userId: user.id },
      data: {
        name: parsed.data.name,
        phone: parsed.data.phone,
        note: parsed.data.note,
      },
    });
    if (result.count === 0) return { error: "Kontak tidak ditemukan." };
    revalidatePath("/kontak");
    return { saved: true, id };
  } catch (error) {
    if (isDuplicate(error)) return { error: "Nama itu sudah dipakai kontak lain." };
    console.error("[kontak] gagal mengubah", error);
    return { error: "Gagal menyimpan perubahan. Coba lagi." };
  }
}

export async function deleteContactAction(id: string): Promise<{ ok: boolean; error?: string }> {
  const user = await requireOnboardedUser();
  try {
    const result = await prisma.contact.deleteMany({ where: { id, userId: user.id } });
    if (result.count === 0) return { ok: false, error: "Kontak tidak ditemukan." };
    revalidatePath("/kontak");
    return { ok: true };
  } catch (error) {
    console.error("[kontak] gagal menghapus", error);
    return { ok: false, error: "Gagal menghapus kontak. Coba lagi." };
  }
}
