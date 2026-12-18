import { NextResponse, userAgent, type NextRequest } from "next/server";
import { shouldShowLanding } from "@/utils/device.utils";

// Aucune redirection d'authentification ici : la session est émise par l'API (cookie httpOnly
// sur le domaine de l'API), illisible depuis l'origine Next.js. Elle est vérifiée côté client (AuthContext).
// Le middleware choisit seulement entre l'app (smartphones) et la landing (ordinateurs, tablettes, robots).
export function middleware(request: NextRequest) {
    const { device, isBot } = userAgent(request);
    const { pathname, search } = request.nextUrl;

    const response = shouldShowLanding(pathname, device.type, isBot)
        ? NextResponse.rewrite(new URL(`/landing${search}`, request.url))
        : NextResponse.next();
    // Même URL, contenu différent selon l'appareil : un cache partagé ne doit pas les mélanger.
    // Next réécrit `Vary` pour les pages App Router, d'où le `Cache-Control: private` (lui conservé).
    response.headers.set("Vary", "User-Agent");
    response.headers.set("Cache-Control", "private, no-cache");
    return response;
}

export const config = {
    matcher: [
        "/((?!api|_next/static|_next/image|favicon.ico|favicon-32.png|sw.js|manifest.json|robots.txt|sitemap.xml|icons|images|offline).*)",
    ],
};
