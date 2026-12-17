"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireOnboardedUser } from "@/lib/auth/current-user";
import { fromDateInputValue } from "@/lib/date";
import { computeSplit } from "@/lib/splitbill/calc";
import { splitBillPayloadSchema } from "@/lib/splitbill/validation";
import { fieldErrorsFrom } from "@/lib/validation";

export type SplitBillFormState = {
  error?: string;
  fieldErrors?: Record<string, string>;
} | null;

export async function createSplitBillAction(
  _prevState: SplitBillFormState,
  formData: FormData,
): Promise<SplitBillFormState> {
  const user = await requireOnboardedUser();

  const raw = formData.get("payload");
  if (typeof raw !== "string" || raw.length === 0) {
    return { error: "Data tagihan tidak terbaca. Muat ulang halaman lalu coba lagi." };
  }

  let payloadJson: unknown;
  try {
    payloadJson = JSON.parse(raw);
  } catch {
    return { error: "Data tagihan rusak. Muat ulang halaman lalu coba lagi." };
  }

  const parsed = splitBillPayloadSchema.safeParse(payloadJson);
  if (!parsed.success) {
    return {
      fieldErrors: fieldErrorsFrom(parsed.error),
      error: "Periksa lagi isian yang ditandai.",
    };
  }

  const payload = parsed.data;
  const keys = payload.participants.map((_, index) => `p${index}`);

  const computed = computeSplit({
    mode: payload.mode,
    participants: payload.participants.map((participant, index) => ({
      key: keys[index],
      name: participant.name,
    })),
    total: payload.total,
    taxPercent: payload.taxPercent,
    servicePercent: payload.servicePercent,
    items: payload.items.map((item) => ({
      name: item.name,
      amount: item.amount,
      participantKeys: item.participantIndexes.map((index) => keys[index]),
    })),
  });

  if (computed.participants.length !== payload.participants.length) {
    return { error: "Ada peserta tanpa nama. Lengkapi dulu." };
  }

  const participantIds = payload.participants.map(() => randomUUID());
  const itemIds = payload.items.map(() => randomUUID());

  let billId: string;
  try {
    // Satu operasi tulis bersarang: tagihan + peserta + item + pembagian item.
    const bill = await prisma.splitBill.create({
      data: {
        userId: user.id,
        title: payload.title,
        date: fromDateInputValue(payload.date),
        splitMode: payload.mode,
        subtotal: computed.subtotal,
        taxPercent: computed.taxPercent,
        servicePercent: computed.servicePercent,
        taxAmount: computed.taxAmount,
        serviceAmount: computed.serviceAmount,
        totalAmount: computed.totalAmount,
        note: payload.note,
        participants: {
          create: computed.participants.map((participant, index) => ({
            id: participantIds[index],
            contactId: payload.participants[index].contactId ?? null,
            name: participant.name,
            isHost: payload.participants[index].isHost,
            shareAmount: participant.amount,
            sortOrder: index,
          })),
        },
        items:
          payload.mode === "items"
            ? {
                create: computed.items.map((item, index) => ({
                  id: itemIds[index],
                  name: item.name,
                  amount: item.amount,
                  sortOrder: index,
                  shares: {
                    create: item.shares.map((share) => ({
                      id: randomUUID(),
                      participantId: participantIds[Number(share.key.slice(1))],
                    })),
                  },
                })),
              }
            : undefined,
      },
      select: { id: true },
    });
    billId = bill.id;
  } catch (error) {
    console.error("[split-bill] gagal membuat tagihan", error);
    return { error: "Gagal menyimpan tagihan. Coba lagi sebentar." };
  }

  // Catat piutang untuk setiap peserta yang bukan pembayar (satu perintah batch).
  const debtRows = computed.participants
    .map((participant, index) => ({ participant, index }))
    .filter(({ participant, index }) => !payload.participants[index].isHost && participant.amount > 0)
    .map(({ participant, index }) => ({
      id: randomUUID(),
      userId: user.id,
      contactId: payload.participants[index].contactId ?? null,
      contactName: participant.name,
      direction: "owed_to_me",
      amount: participant.amount,
      description: payload.title,
      splitBillId: billId,
      splitParticipantId: participantIds[index],
    }));

  if (debtRows.length > 0) {
    try {
      await prisma.debt.createMany({ data: debtRows });
    } catch (error) {
      console.error("[split-bill] gagal mencatat piutang", error);
    }
  }

  revalidatePath("/split-bill");
  revalidatePath("/utang");
  redirect(`/split-bill/${billId}?status=baru`);
}

export async function deleteSplitBillAction(id: string): Promise<{ ok: boolean; error?: string }> {
  const user = await requireOnboardedUser();
  try {
    const result = await prisma.splitBill.deleteMany({ where: { id, userId: user.id } });
    if (result.count === 0) return { ok: false, error: "Tagihan tidak ditemukan." };
    revalidatePath("/split-bill");
    revalidatePath("/utang");
    return { ok: true };
  } catch (error) {
    console.error("[split-bill] gagal menghapus", error);
    return { ok: false, error: "Gagal menghapus tagihan. Coba lagi." };
  }
}
