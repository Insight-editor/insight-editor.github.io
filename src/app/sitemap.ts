import type { MetadataRoute } from "next";
import { NAV, SITE_URL } from "@/lib/site";

export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  return NAV.map(({ href }) => ({ url: `${SITE_URL}${href}`, changeFrequency: "weekly" }));
}
