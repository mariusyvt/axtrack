import { beforeEach, describe, expect, it } from "vitest";
import { Exercise } from "@/types/exercise.types";
import { collectCheckedSetIds } from "@/utils/session-history.utils";
import { writeCheckedSets } from "@/utils/storage.utils";

describe("historique des séries", () => {
    beforeEach(() => localStorage.clear());

    it("ne renvoie que les séries cochées encore présentes", () => {
        const exercises = [
            { id: 1, sets: [{ id: 10 }, { id: 11 }] },
            { id: 2, sets: [{ id: 20 }] },
        ] as unknown as Exercise[];
        writeCheckedSets(1, [10, 99]);
        writeCheckedSets(2, [20]);
        expect(collectCheckedSetIds(exercises)).toEqual([10, 20]);
    });
});
