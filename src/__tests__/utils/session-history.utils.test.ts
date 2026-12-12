import { beforeEach, describe, expect, it } from "vitest";
import { Exercise } from "@/types/exercise.types";
import { SessionSet } from "@/types/session.types";
import {
    collectCheckedSetIds,
    findPreviousSet,
    formatPreviousSet,
    indexPreviousSets,
} from "@/utils/session-history.utils";
import { writeCheckedSets } from "@/utils/storage.utils";

const sessionSet = (overrides: Partial<SessionSet>): SessionSet => ({
    id: 1,
    exercise_id: 3,
    exercise_name: "Développé couché",
    exercise_type: "reps",
    kind: "set",
    superset_name: null,
    set_number: 1,
    weight: 60,
    reps: 10,
    duration_seconds: 0,
    ...overrides,
});

describe("historique des séries", () => {
    beforeEach(() => localStorage.clear());

    it("retrouve la série précédente par type, numéro et nom de superset", () => {
        const index = indexPreviousSets([
            sessionSet({ id: 1 }),
            sessionSet({ id: 2, kind: "drop_set", weight: 40 }),
            sessionSet({ id: 3, kind: "superset", superset_name: "Dips", reps: 12 }),
        ]);
        expect(findPreviousSet(index, "sets", 1)?.id).toBe(1);
        expect(findPreviousSet(index, "drop-sets", 1)?.id).toBe(2);
        expect(findPreviousSet(index, "supersets", 1, "Dips")?.id).toBe(3);
        expect(findPreviousSet(index, "supersets", 1, "Tractions")).toBeUndefined();
        expect(findPreviousSet(index, "sets", 2)).toBeUndefined();
    });

    it("formate poids et reps, ou la durée pour une série principale de cardio", () => {
        expect(formatPreviousSet(sessionSet({ weight: 62.5 }), "reps", true)).toEqual({ weight: "62,5 kg", value: "10 reps" });
        expect(formatPreviousSet(sessionSet({ weight: 0, duration_seconds: 90 }), "duration", true)).toEqual({
            weight: "–",
            value: "1:30",
        });
    });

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
