import { DEFAULT_RESERVE_PERCENT, type BudgetComponent } from "./calc";

export type EventBudgetTemplate = {
  id: string;
  label: string;
  name: string;
  eventType: string;
  participants: number;
  reservePercent: number;
  components: BudgetComponent[];
};

/** Template awal yang bisa diedit bebas setelah dipilih. */
export const EVENT_BUDGET_TEMPLATES: EventBudgetTemplate[] = [
  {
    id: "seminar",
    label: "Seminar kampus",
    name: "Seminar Karier Bisdig",
    eventType: "Seminar",
    participants: 100,
    reservePercent: DEFAULT_RESERVE_PERCENT,
    components: [
      { name: "Konsumsi peserta", kind: "per_person", amount: 25_000 },
      { name: "Sewa aula", kind: "fixed", amount: 1_500_000 },
      { name: "Sound & proyektor", kind: "fixed", amount: 700_000 },
      { name: "Sertifikat & name tag", kind: "per_person", amount: 5_000 },
      { name: "Honor pembicara", kind: "fixed", amount: 1_000_000 },
    ],
  },
  {
    id: "bukber",
    label: "Buka bersama",
    name: "Buka Bersama Himpunan",
    eventType: "Buka bersama",
    participants: 50,
    reservePercent: DEFAULT_RESERVE_PERCENT,
    components: [
      { name: "Paket makan", kind: "per_person", amount: 35_000 },
      { name: "Takjil & minum", kind: "per_person", amount: 10_000 },
      { name: "Sewa tempat", kind: "fixed", amount: 500_000 },
      { name: "Dekorasi", kind: "fixed", amount: 200_000 },
    ],
  },
  {
    id: "lomba",
    label: "Lomba / kepanitiaan",
    name: "Lomba 17 Agustus Kampus",
    eventType: "Lomba",
    participants: 75,
    reservePercent: DEFAULT_RESERVE_PERCENT,
    components: [
      { name: "Hadiah juara", kind: "fixed", amount: 1_200_000 },
      { name: "Perlengkapan lomba", kind: "fixed", amount: 400_000 },
      { name: "Konsumsi panitia", kind: "per_person", amount: 15_000 },
      { name: "Dokumentasi", kind: "fixed", amount: 300_000 },
    ],
  },
  {
    id: "mubes",
    label: "Rapat / musyawarah",
    name: "Musyawarah Anggota",
    eventType: "Rapat",
    participants: 40,
    reservePercent: DEFAULT_RESERVE_PERCENT,
    components: [
      { name: "Konsumsi", kind: "per_person", amount: 20_000 },
      { name: "Cetak laporan", kind: "fixed", amount: 150_000 },
      { name: "Sewa ruang", kind: "fixed", amount: 400_000 },
    ],
  },
];

export function findTemplate(id: string | null | undefined): EventBudgetTemplate | null {
  if (!id) return null;
  return EVENT_BUDGET_TEMPLATES.find((template) => template.id === id) ?? null;
}
