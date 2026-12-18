import { getPublicAppUrl } from "@/utils/qr-code.utils";

/** URL canonique du site (`https://${APP_DOMAIN}` en production), ou `null` si non définie au build. */
export const SITE_URL = getPublicAppUrl();

export const SITE_NAME = "AxTrack";
export const SITE_TITLE = "AxTrack — Suivi de musculation";
export const SITE_DESCRIPTION =
    "Planifie tes séances, détaille tes exercices et suis ta progression : séries, dégressifs, supersets, chrono et statistiques de la semaine.";

/** Pages publiques et indexables. Le reste (app, authentification) est derrière une connexion. */
export const PUBLIC_PATHS = ["/", "/legal/cgu", "/legal/confidentialite", "/legal/mentions-legales"] as const;

/** Chemins à ne pas explorer : pages d'authentification et liens reçus par email. */
export const DISALLOWED_PATHS = [
    "/landing",
    "/signin",
    "/signup",
    "/forgot-password",
    "/reset-password",
    "/verify-email",
    "/email-change",
    "/offline",
] as const;

export const absoluteUrl = (path: string, base: string) => new URL(path, `${base}/`).toString();
