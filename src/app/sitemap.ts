import type { MetadataRoute } from "next";

/**
 * Single-route deployment: the public landing/portal lives at `/`
 * (hash views are client-side states, not separate documents), so the
 * sitemap intentionally lists exactly one canonical URL.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const configured = process.env.NEXT_PUBLIC_SITE_URL;
  let base = "http://localhost:3000";
  if (configured) {
    try {
      const parsed = new URL(configured);
      if (parsed.protocol === "https:" || parsed.protocol === "http:") {
        base = parsed.origin;
      }
    } catch {
      base = "http://localhost:3000";
    }
  }
  return [
    {
      url: `${base}/`,
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 1,
    },
  ];
}
