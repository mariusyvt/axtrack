/**
 * Chemins jamais remplacés par la landing : liens reçus par email (ouverts sur ordinateur),
 * page hors ligne, pages légales, landing elle-même et fichiers statiques.
 */
export const LANDING_EXCLUDED_PATHS = [
    "/verify-email",
    "/reset-password",
    "/email-change",
    "/offline",
    "/legal",
    "/landing",
    "/api",
    "/_next",
    "/icons",
    "/images",
    "/sw.js",
    "/manifest.json",
    "/favicon.ico",
    "/favicon-32.png",
] as const;

const matchesPath = (pathname: string, base: string) => pathname === base || pathname.startsWith(`${base}/`);

export const isLandingExcludedPath = (pathname: string) => LANDING_EXCLUDED_PATHS.some((base) => matchesPath(pathname, base));

/**
 * Seuls les smartphones (`device.type === "mobile"` de `userAgent()`) accèdent à l'app.
 * Ordinateurs, tablettes et UA inconnus (dont iPadOS, qui s'annonce comme un Mac) voient la landing.
 */
export const shouldShowLanding = (pathname: string, deviceType: string | undefined) =>
    deviceType !== "mobile" && !isLandingExcludedPath(pathname);
