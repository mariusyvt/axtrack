import { describe, expect, it } from "vitest";
import { isLandingExcludedPath, shouldShowLanding } from "@/utils/device.utils";

describe("shouldShowLanding", () => {
    it("laisse l'app aux smartphones", () => {
        expect(shouldShowLanding("/", "mobile")).toBe(false);
        expect(shouldShowLanding("/signin", "mobile")).toBe(false);
        expect(shouldShowLanding("/workouts/3", "mobile")).toBe(false);
    });

    it("affiche la landing sur ordinateur, tablette et appareil inconnu", () => {
        expect(shouldShowLanding("/", undefined)).toBe(true);
        expect(shouldShowLanding("/signin", "tablet")).toBe(true);
        expect(shouldShowLanding("/workouts", "desktop")).toBe(true);
        expect(shouldShowLanding("/profile", "smarttv")).toBe(true);
    });

    it("ne remplace jamais les liens d'email, /offline, /legal, /landing ni les fichiers statiques", () => {
        for (const path of [
            "/verify-email",
            "/reset-password",
            "/reset-password/abc",
            "/email-change",
            "/offline",
            "/legal/cgu",
            "/landing",
            "/api/health",
            "/_next/data/x.json",
            "/icons/axtrack-192x192.png",
            "/images/DumbellCross.webp",
            "/sw.js",
            "/manifest.json",
            "/favicon-32.png",
        ]) {
            expect(shouldShowLanding(path, undefined)).toBe(false);
        }
    });

    it("compare des segments entiers", () => {
        expect(isLandingExcludedPath("/offline-mode")).toBe(false);
        expect(isLandingExcludedPath("/landingx")).toBe(false);
        expect(isLandingExcludedPath("/verify-email/123")).toBe(true);
    });
});
