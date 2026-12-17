import { existsSync, readFileSync, writeFileSync } from "node:fs";

/**
 * Tulis/perbarui satu variabel di file `.dev.vars` tanpa menyentuh baris lain.
 * Nilai tidak pernah dicetak oleh helper ini.
 */
export function setDevVar(filePath, key, value) {
  if (!/^[A-Z][A-Z0-9_]*$/.test(key)) throw new Error(`Nama variabel tidak sah: ${key}`);
  if (/[\r\n]/.test(value)) throw new Error(`Nilai ${key} tidak boleh berisi baris baru.`);

  const existing = existsSync(filePath) ? readFileSync(filePath, "utf8") : "";
  const lines = existing.length > 0 ? existing.replace(/\r\n/g, "\n").split("\n") : [];
  if (lines.length > 0 && lines[lines.length - 1] === "") lines.pop();

  const needsQuote = /[\s#"']/.test(value);
  const rendered = `${key}=${needsQuote ? `"${value.replace(/"/g, '\\"')}"` : value}`;

  const next = [];
  let replaced = false;
  for (const line of lines) {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=/);
    if (match && match[1] === key) {
      if (!replaced) {
        next.push(rendered);
        replaced = true;
      }
      continue;
    }
    next.push(line);
  }
  if (!replaced) next.push(rendered);

  writeFileSync(filePath, `${next.join("\n")}\n`, "utf8");
}
