import type { MetadataRoute } from "next";
import { absoluteUrl, PUBLIC_PATHS, SITE_URL } from "@/utils/seo.utils";

// Un sitemap exige des URL absolues : vide tant que NEXT_PUBLIC_APP_URL n'est pas définie au build.
export default function sitemap(): MetadataRoute.Sitemap {
    const base = SITE_URL;
    if (!base) return [];
    return PUBLIC_PATHS.map((path) => ({
        url: absoluteUrl(path, base),
        changeFrequency: path === "/" ? "monthly" : "yearly",
        priority: path === "/" ? 1 : 0.3,
    }));
}
