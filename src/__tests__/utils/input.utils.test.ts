import { describe, expect, it, vi } from "vitest";
import type { FocusEvent } from "react";
import { moveCaretToEnd } from "@/utils/input.utils";

describe("moveCaretToEnd", () => {
    it("place le curseur en fin de valeur après le focus", () => {
        vi.useFakeTimers();
        const input = document.createElement("input");
        input.value = "12,5";
        document.body.appendChild(input);
        input.focus();
        input.setSelectionRange(0, 0);

        moveCaretToEnd({ currentTarget: input } as FocusEvent<HTMLInputElement>);
        vi.runAllTimers();

        expect(input.selectionStart).toBe(4);
        expect(input.selectionEnd).toBe(4);
        input.remove();
        vi.useRealTimers();
    });
});
