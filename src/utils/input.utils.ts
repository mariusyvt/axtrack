import type { FocusEvent } from "react";

/**
 * Place le curseur en fin de valeur à la prise de focus. Différé : iOS positionne
 * le curseur à l'endroit du tap après l'événement `focus`.
 */
export const moveCaretToEnd = (e: FocusEvent<HTMLInputElement>) => {
    const input = e.currentTarget;
    setTimeout(() => {
        if (document.activeElement !== input) return;
        const end = input.value.length;
        input.setSelectionRange(end, end);
    }, 0);
};
