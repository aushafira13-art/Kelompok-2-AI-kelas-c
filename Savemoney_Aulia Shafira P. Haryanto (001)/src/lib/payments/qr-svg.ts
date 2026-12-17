import qrcode from "qrcode-generator";

/**
 * Pembuat QR versi SVG tanpa canvas dan tanpa modul native, jadi jalan di
 * Cloudflare Workers. Pustaka: `qrcode-generator` (versi dipin di package.json).
 */

export type QrSvgOptions = {
  /** Margin dalam modul QR (bukan piksel). */
  margin?: number;
  errorCorrection?: "L" | "M" | "Q" | "H";
  /** Lebar tiap modul pada viewBox; SVG tetap responsif karena `scalable`. */
  cellSize?: number;
};

export function renderQrSvg(text: string, options: QrSvgOptions = {}): string {
  const payload = text.trim();
  if (!payload) throw new Error("Teks QR kosong.");

  const qr = qrcode(0, options.errorCorrection ?? "M");
  qr.addData(payload, "Byte");
  qr.make();
  return qr.createSvgTag({
    cellSize: options.cellSize ?? 4,
    margin: options.margin ?? 2,
    scalable: true,
  });
}
