import type { MetadataRoute } from "next";
import { absoluteUrl, DISALLOWED_PATHS, SITE_URL } from "@/utils/seo.utils";

export default function robots(): MetadataRoute.Robots {
    return {
        rules: { userAgent: "*", allow: "/", disallow: [...DISALLOWED_PATHS] },
        ...(SITE_URL && { sitemap: absoluteUrl("/sitemap.xml", SITE_URL), host: SITE_URL }),
    };
}
