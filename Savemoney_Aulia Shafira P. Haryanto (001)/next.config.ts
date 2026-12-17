import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Aplikasi ini sepenuhnya personal & dinamis (baca sesi + database di setiap
  // request), jadi Cache Components tidak dipakai agar halaman dashboard tidak
  // pernah di-cache lintas pengguna.
  cacheComponents: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
