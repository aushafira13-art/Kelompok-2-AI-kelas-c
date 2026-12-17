export type DefaultCategory = {
  slug: string;
  name: string;
  icon: string;
  color: string;
  sortOrder: number;
};

/** Kategori default yang disalin ke setiap pengguna baru. */
export const DEFAULT_CATEGORIES: DefaultCategory[] = [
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

export const CATEGORY_SLUGS = DEFAULT_CATEGORIES.map((category) => category.slug);

export function categoryBySlug(slug: string): DefaultCategory | undefined {
  return DEFAULT_CATEGORIES.find((category) => category.slug === slug);
}

/** "Jajan Kampus" -> "jajan-kampus" (dipakai untuk kategori buatan pengguna). */
export function slugifyCategoryName(name: string): string {
  const slug = name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 30);
  return slug || "kategori";
}
