"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireOnboardedUser } from "@/lib/auth/current-user";
import { eventBudgetDb } from "@/lib/eventbudget/store";
import { eventBudgetSchema, parseComponentsJson } from "@/lib/eventbudget/validation";
import { requirePro } from "@/lib/subscription/access";
import { fieldErrorsFrom } from "@/lib/validation";

export type EventBudgetFormState = {
  error?: string;
  fieldErrors?: Record<string, string>;
  saved?: boolean;
  id?: string;
} | null;

const PATH = "/anggaran-acara";

/** Anggaran acara hanya untuk mode mahasiswa. */
function canUseEventBudget(mode: string) {
  return mode === "mahasiswa";
}

export async function saveEventBudgetAction(
  _prevState: EventBudgetFormState,
  formData: FormData,
): Promise<EventBudgetFormState> {
  const user = await requireOnboardedUser();
  if (!canUseEventBudget(user.mode)) return { error: "Anggaran acara hanya tersedia di mode mahasiswa." };
  await requirePro(user, "eventBudget");

  const parsed = eventBudgetSchema.safeParse({
    id: String(formData.get("id") ?? ""),
    name: String(formData.get("name") ?? ""),
    eventType: String(formData.get("eventType") ?? ""),
    participants: String(formData.get("participants") ?? "0"),
    reservePercent: String(formData.get("reservePercent") ?? "10"),
    components: parseComponentsJson(formData.get("components")),
  });

  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error) };
  const data = parsed.data;

  try {
    if (data.id) {
      const existing = await eventBudgetDb.eventBudget.findFirst({
        where: { id: data.id, userId: user.id },
        select: { id: true },
      });
      if (!existing) return { error: "Anggaran tidak ditemukan." };

      await eventBudgetDb.eventBudget.update({
        where: { id: existing.id },
        data: {
          name: data.name,
          eventType: data.eventType,
          participants: data.participants,
          reservePercent: data.reservePercent,
        },
      });

      // Tanpa transaksi: tulis komponen baru dulu, baru hapus yang lama.
      const created: string[] = [];
      for (const [index, component] of data.components.entries()) {
        const row = await eventBudgetDb.eventBudgetItem.create({
          data: {
            budgetId: existing.id,
            name: component.name,
            kind: component.kind,
            amount: component.amount,
            sortOrder: index,
          },
        });
        created.push(row.id);
      }
      await eventBudgetDb.eventBudgetItem.deleteMany({
        where: { budgetId: existing.id, id: { notIn: created } },
      });

      revalidatePath(PATH);
      return { saved: true, id: existing.id };
    }

    const budget = await eventBudgetDb.eventBudget.create({
      data: {
        userId: user.id,
        name: data.name,
        eventType: data.eventType,
        participants: data.participants,
        reservePercent: data.reservePercent,
        components: {
          create: data.components.map((component, index) => ({
            name: component.name,
            kind: component.kind,
            amount: component.amount,
            sortOrder: index,
          })),
        },
      },
      select: { id: true },
    });

    revalidatePath(PATH);
    return { saved: true, id: budget.id };
  } catch (error) {
    console.error("[anggaran-acara] gagal menyimpan", error);
    return { error: "Gagal menyimpan anggaran. Coba lagi sebentar lagi." };
  }
}

/** Hapus anggaran milik sendiri. Dipakai sebagai form action di daftar. */
export async function deleteEventBudgetAction(formData: FormData): Promise<void> {
  const user = await requireOnboardedUser();
  if (!canUseEventBudget(user.mode)) redirect(PATH);

  const id = String(formData.get("id") ?? "").trim();
  if (!id) redirect(PATH);

  await eventBudgetDb.eventBudget.deleteMany({ where: { id, userId: user.id } });
  revalidatePath(PATH);
  redirect(PATH);
}
