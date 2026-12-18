import { afterEach, describe, expect, it, vi } from "vitest";
import { isChunkLoadError, reloadForNewVersion } from "@/utils/chunk-reload.utils";

describe("fichiers JS d'une ancienne version", () => {
    afterEach(() => {
        sessionStorage.clear();
        vi.restoreAllMocks();
    });

    it("reconnaît une erreur de chargement de chunk", () => {
        const chunk = new Error("Loading chunk 123 failed.");
        chunk.name = "ChunkLoadError";
        expect(isChunkLoadError(chunk)).toBe(true);
        expect(isChunkLoadError(new TypeError("Failed to fetch dynamically imported module: /x.js"))).toBe(true);
        expect(isChunkLoadError(new Error("Cannot read properties of undefined"))).toBe(false);
        expect(isChunkLoadError(undefined)).toBe(false);
    });

    it("recharge une seule fois, et jamais hors ligne", () => {
        const reload = vi.fn();
        vi.spyOn(window, "location", "get").mockReturnValue({ ...window.location, reload });
        const online = vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
        expect(reloadForNewVersion()).toBe(false);

        online.mockReturnValue(true);
        expect(reloadForNewVersion()).toBe(true);
        expect(reloadForNewVersion()).toBe(false);
        expect(reload).toHaveBeenCalledOnce();
    });
});
