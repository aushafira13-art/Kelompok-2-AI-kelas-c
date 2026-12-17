/**
 * Parser nominal gaya Indonesia.
 * Didukung: "15rb", "15 k", "2,5jt", "2.5 juta", "20.000", "Rp 1.250.000",
 * "dua puluh ribu", "seratus lima puluh ribu", "lima belas ribu".
 *
 * Dipakai oleh input cepat (Fase 2) dan pengujian unit.
 */

const UNIT_WORDS: Record<string, number> = {
  nol: 0,
  satu: 1,
  dua: 2,
  tiga: 3,
  empat: 4,
  lima: 5,
  enam: 6,
  tujuh: 7,
  delapan: 8,
  sembilan: 9,
  sepuluh: 10,
  sebelas: 11,
};

const SCALE_WORDS = new Set(["puluh", "ratus", "belas", "ribu", "juta", "miliar"]);
const FILLER_WORDS = new Set(["rp", "rupiah", "perak", "aja", "saja", "sih", "sekitar", "kurang", "lebih"]);

export type ParsedAmount = {
  amount: number;
  /** Teks yang menghasilkan nominal, mis. "15rb" atau "dua puluh ribu". */
  raw: string;
  index: number;
};

function normalizeText(text: string) {
  return text.toLowerCase().replace(/\s+/g, " ").trim();
}

/** "2.500.000" -> 2500000 ; "2,5" -> 2.5 ; "15.000" -> 15000 */
function parseNumericToken(token: string, hasSuffix: boolean): number | null {
  const cleaned = token.replace(/^rp\.?/, "").trim();
  if (!cleaned) return null;

  const hasComma = cleaned.includes(",");
  const hasDot = cleaned.includes(".");

  if (hasComma && hasDot) {
    // "1.250.000,50" (id) — titik ribuan, koma desimal.
    const normalized = cleaned.replace(/\./g, "").replace(",", ".");
    const value = Number(normalized);
    return Number.isFinite(value) ? value : null;
  }

  if (hasComma) {
    const value = Number(cleaned.replace(",", "."));
    return Number.isFinite(value) ? value : null;
  }

  if (hasDot) {
    const thousandGroups = /^\d{1,3}(\.\d{3})+$/.test(cleaned);
    if (thousandGroups && !hasSuffix) return Number(cleaned.replace(/\./g, ""));
    // "2.5jt" / "2.500jt" -> desimal bila suffix, atau ribuan bila 3 digit rapi
    if (thousandGroups) return Number(cleaned.replace(/\./g, ""));
    const value = Number(cleaned);
    return Number.isFinite(value) ? value : null;
  }

  const value = Number(cleaned);
  return Number.isFinite(value) ? value : null;
}

function suffixMultiplier(suffix: string | undefined): number {
  switch ((suffix ?? "").toLowerCase()) {
    case "k":
    case "rb":
    case "ribu":
    case "ribuan":
      return 1_000;
    case "jt":
    case "juta":
      return 1_000_000;
    case "m":
    case "miliar":
      return 1_000_000_000;
    default:
      return 1;
  }
}

/** Ubah deretan kata angka menjadi nilai. Null bila bukan deretan angka. */
export function wordsToNumber(words: string[]): number | null {
  let total = 0;
  let group = 0;
  let last = 0;
  let sawNumberWord = false;

  for (const word of words) {
    if (word in UNIT_WORDS) {
      const value = UNIT_WORDS[word];
      group += value;
      last = value;
      sawNumberWord = true;
      continue;
    }
    if (word === "seratus") {
      group += 100;
      last = 100;
      sawNumberWord = true;
      continue;
    }
    if (word === "seribu") {
      total += (group || 1) * 1_000;
      group = 0;
      last = 0;
      sawNumberWord = true;
      continue;
    }
    if (word === "puluh" || word === "ratus") {
      const factor = word === "puluh" ? 10 : 100;
      group = group - last + Math.max(last, 1) * factor;
      last = Math.max(last, 1) * factor;
      continue;
    }
    if (word === "belas") {
      group += 10;
      last += 10;
      continue;
    }
    if (word === "ribu") {
      total += (group || 1) * 1_000;
      group = 0;
      last = 0;
      continue;
    }
    if (word === "juta") {
      total += (group || 1) * 1_000_000;
      group = 0;
      last = 0;
      continue;
    }
    if (word === "miliar") {
      total += (group || 1) * 1_000_000_000;
      group = 0;
      last = 0;
      continue;
    }
    if (FILLER_WORDS.has(word)) continue;
    return null;
  }

  if (!sawNumberWord) return null;
  return total + group;
}

/**
 * Cari nominal pertama di dalam teks bebas.
 * Contoh: parseAmountFromText("bakso 15rb") -> { amount: 15000, raw: "15rb" }
 */
export function parseAmountFromText(text: string): ParsedAmount | null {
  if (!text) return null;
  const normalized = normalizeText(text);

  // 1) Angka + suffix satuan ("15rb", "2,5jt", "Rp 20.000")
  const numericRe = /(?:rp\.?\s*)?(\d[\d.,]*)\s*(rb|ribu|ribuan|k|jt|juta|miliar|m)?\b/gi;
  let match: RegExpExecArray | null;
  while ((match = numericRe.exec(normalized))) {
    const rawNumber = match[1] ?? "";
    const suffix = match[2];
    // Hindari menangkap "2 orang" sebagai nominal 2 rupiah.
    if (!suffix && !/^\d{1,3}([.,]\d{3})+$/.test(rawNumber) && rawNumber.length < 3) {
      continue;
    }
    const parsed = parseNumericToken(rawNumber, Boolean(suffix));
    if (parsed === null) continue;
    const amount = Math.round(parsed * suffixMultiplier(suffix));
    if (amount <= 0) continue;
    return { amount, raw: match[0].trim(), index: match.index };
  }

  // 2) Kata angka ("dua puluh ribu")
  const tokens = normalized.split(/[^a-z0-9]+/).filter(Boolean);
  for (let i = 0; i < tokens.length; i += 1) {
    const token = tokens[i];
    const isNumberStart = token in UNIT_WORDS || token === "seratus" || token === "seribu";
    if (!isNumberStart) continue;

    const collected: string[] = [];
    for (let j = i; j < tokens.length; j += 1) {
      const candidate = tokens[j];
      const allowed =
        candidate in UNIT_WORDS ||
        candidate === "seratus" ||
        candidate === "seribu" ||
        SCALE_WORDS.has(candidate);
      if (!allowed) break;
      collected.push(candidate);
    }
    if (collected.length === 0) continue;
    const value = wordsToNumber(collected);
    if (value && value > 0) {
      return { amount: value, raw: collected.join(" "), index: normalized.indexOf(collected[0]) };
    }
  }

  return null;
}

export function parseIndonesianAmount(text: string): number | null {
  return parseAmountFromText(text)?.amount ?? null;
}
