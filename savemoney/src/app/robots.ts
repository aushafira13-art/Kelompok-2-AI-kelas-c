import type { MetadataRoute } from "next";

/**
 * Area /admin tidak boleh diindeks mesin pencari. Tidak ada sitemap yang
 * memuat rute admin.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/admin", "/admin/"],
    },
  };
}
