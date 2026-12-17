import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { requireOnboardedUser } from "@/lib/auth/current-user";
import { getBusinessSettings } from "@/lib/queries/business";
import { getHppDetail } from "@/lib/queries/hpp";
import { formatDateID } from "@/lib/date";
import { isPro, PRO_FEATURES } from "@/lib/subscription/access";
import { HppCalculator } from "@/components/business/hpp-calculator";

export const metadata: Metadata = { title: "Hitung HPP" };

export default async function HppDetailPage({ params }: { params: Promise<{ productId: string }> }) {
  const user = await requireOnboardedUser();
  const { productId } = await params;
  if (!(await isPro(user))) redirect(`/langganan?fitur=${PRO_FEATURES.hpp}`);
  const [detail, settings] = await Promise.all([
    getHppDetail(user.id, productId),
    getBusinessSettings(user.id),
  ]);
  if (!detail) notFound();

  return (
    <HppCalculator
      product={detail.product}
      businessType={settings.businessType}
      initialRecipe={
        detail.recipe
          ? {
              batchUnits: detail.recipe.batchUnits,
              packagingCost: detail.recipe.packagingCost,
              laborCost: detail.recipe.laborCost,
              otherCost: detail.recipe.otherCost,
              appliedAt: detail.recipe.appliedAt
                ? formatDateID(detail.recipe.appliedAt, { day: "numeric", month: "short", year: "numeric" })
                : null,
            }
          : null
      }
      initialItems={detail.ingredients.map((item) => ({
        name: item.name,
        packPrice: item.packPrice,
        packQty: item.packQty,
        packUnit: item.packUnit,
        qtyUsed: item.qtyUsed,
        useUnit: item.useUnit,
      }))}
    />
  );
}
