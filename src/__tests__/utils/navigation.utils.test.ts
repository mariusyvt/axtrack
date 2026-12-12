import { describe, expect, it } from "vitest";
import { canGoBack, trackNavigation } from "@/utils/navigation.utils";

describe("navigation.utils", () => {
    it("suit les allers et retours dans l'app", () => {
        expect(canGoBack()).toBe(false);
        trackNavigation("/");
        expect(canGoBack()).toBe(false);
        trackNavigation("/history");
        trackNavigation("/history");
        expect(canGoBack()).toBe(true);
        trackNavigation("/history/12");
        trackNavigation("/history");
        trackNavigation("/");
        expect(canGoBack()).toBe(false);
    });
});
