import type { PrismaClient } from "@prisma/client";

/**
 * Hapus akun beserta seluruh datanya tanpa `$transaction` (D1).
 *
 * Urutan: tabel anak dulu (yang tidak punya `userId` sendiri), lalu tabel milik
 * pengguna, terakhir baris `User`. Semua memakai `deleteMany` berfilter `userId`
 * atau relasinya, jadi aman diulang: kalau proses terhenti di tengah, jalankan
 * lagi dan sisa baris akan terhapus. `AdminAction` sengaja tidak disentuh
 * (jejak audit admin, tanpa foreign key ke User).
 *
 * @returns `true` bila baris User benar-benar dihapus panggilan ini.
 */
export async function deleteAccountData(prisma: PrismaClient, userId: string): Promise<boolean> {
  // Kontak, split bill, utang
  await prisma.splitItemShare.deleteMany({
    where: {
      OR: [{ item: { splitBill: { userId } } }, { participant: { splitBill: { userId } } }],
    },
  });
  await prisma.debtPayment.deleteMany({ where: { debt: { userId } } });
  await prisma.debt.deleteMany({ where: { userId } });
  await prisma.splitParticipant.deleteMany({ where: { splitBill: { userId } } });
  await prisma.splitItem.deleteMany({ where: { splitBill: { userId } } });
  await prisma.splitBill.deleteMany({ where: { userId } });
  await prisma.contact.deleteMany({ where: { userId } });

  // Keuangan pribadi
  await prisma.transaction.deleteMany({ where: { userId } });
  await prisma.budget.deleteMany({ where: { userId } });
  await prisma.merchantRule.deleteMany({ where: { userId } });
  await prisma.income.deleteMany({ where: { userId } });
  await prisma.category.deleteMany({ where: { userId } });
  await prisma.usageCounter.deleteMany({ where: { userId } });
  await prisma.userSettings.deleteMany({ where: { userId } });

  // Modul usaha
  await prisma.hppIngredient.deleteMany({ where: { recipe: { userId } } });
  await prisma.hppRecipe.deleteMany({ where: { userId } });
  await prisma.stockMovement.deleteMany({ where: { userId } });
  await prisma.businessSaleItem.deleteMany({ where: { sale: { userId } } });
  await prisma.businessSalePayment.deleteMany({ where: { sale: { userId } } });
  await prisma.businessOrderItem.deleteMany({ where: { order: { userId } } });
  await prisma.businessOrder.deleteMany({ where: { userId } });
  await prisma.businessSale.deleteMany({ where: { userId } });
  await prisma.businessProduct.deleteMany({ where: { userId } });
  await prisma.businessCustomer.deleteMany({ where: { userId } });
  await prisma.businessExpense.deleteMany({ where: { userId } });
  await prisma.businessCashClose.deleteMany({ where: { userId } });
  await prisma.businessProfile.deleteMany({ where: { userId } });

  // Anggaran acara
  await prisma.eventBudgetItem.deleteMany({ where: { budget: { userId } } });
  await prisma.eventBudget.deleteMany({ where: { userId } });

  // Langganan & tagihan
  await prisma.subscription.deleteMany({ where: { userId } });
  await prisma.payment.deleteMany({ where: { userId } });

  // Terakhir: akun itu sendiri
  const result = await prisma.user.deleteMany({ where: { id: userId } });
  return result.count > 0;
}
