import { defineCloudflareConfig } from "@opennextjs/cloudflare";

/**
 * Konfigurasi OpenNext untuk Cloudflare Workers.
 *
 * Tanpa incremental cache: semua halaman Savemoney memakai cookie/sesi dan
 * `cacheComponents: false`, jadi tidak ada ISR yang perlu disimpan.
 */
export default defineCloudflareConfig({});
