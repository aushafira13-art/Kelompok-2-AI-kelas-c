const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const CODE_LENGTH = 6;
const MIN_UNIQUE_CODE = 11;
const MAX_UNIQUE_CODE = 99;

export function generateOrderCode() {
  const bytes = new Uint8Array(CODE_LENGTH);
  crypto.getRandomValues(bytes);

  let suffix = '';

  for (let index = 0; index < bytes.length; index += 1) {
    suffix += ALPHABET[bytes[index] % ALPHABET.length];
  }

  return `STF-${suffix}`;
}

export function pickUniqueCode(baseAmount, takenTotals) {
  const totals = takenTotals instanceof Set ? takenTotals : new Set(takenTotals);

  for (let uniqueCode = MIN_UNIQUE_CODE; uniqueCode <= MAX_UNIQUE_CODE; uniqueCode += 1) {
    if (!totals.has(baseAmount + uniqueCode)) {
      return uniqueCode;
    }
  }

  return null;
}