import { describe, expect, it } from "vitest";
import { SessionSet } from "@/types/session.types";
import {
    buildProgression,
    formatMetric,
    getSetValues,
    summarizeSets,
    getMonthStart,
    groupByMonth,
    groupSetsByExercise,
} from "@/utils/history.utils";

const set = (overrides: Partial<SessionSet>): SessionSet => ({
    id: 1,
    exercise_id: 3,
    library_exercise_id: 7,
    exercise_name: "Squat",
    exercise_type: "reps",
    kind: "set",
    superset_name: null,
    set_number: 1,
    weight: 60,
    reps: 10,
    duration_seconds: 0,
    ...overrides,
});

describe("historique", () => {
    it("donne le 1er du mois en heure locale", () => {
        const start = getMonthStart(new Date(2026, 11, 12, 18, 30));
        expect([start.getFullYear(), start.getMonth(), start.getDate(), start.getHours()]).toEqual([2026, 11, 1, 0]);
    });

    it("regroupe par mois en gardant l'ordre", () => {
        const groups = groupByMonth([
            { id: 1, performed_at: new Date(2026, 11, 12).toISOString() },
            { id: 2, performed_at: new Date(2026, 11, 1).toISOString() },
            { id: 3, performed_at: new Date(2026, 10, 30).toISOString() },
        ]);
        expect(groups.map((g) => [g.label, g.items.map((i) => i.id)])).toEqual([
            ["Décembre 2026", [1, 2]],
            ["Novembre 2026", [3]],
        ]);
    });

    it("regroupe les séries par exercice, y compris un exercice supprimé", () => {
        const groups = groupSetsByExercise([
            set({ id: 1 }),
            set({ id: 2, set_number: 2 }),
            set({ id: 3, exercise_id: null, library_exercise_id: 9, exercise_name: "Dips" }),
        ]);
        expect(groups.map((g) => [g.name, g.exerciseId, g.libraryExerciseId, g.sets.length])).toEqual([
            ["Squat", 3, 7, 2],
            ["Dips", null, 9, 1],
        ]);
    });

    it("sépare les valeurs d'une série selon son type", () => {
        expect(getSetValues(set({ weight: 62.5, reps: 8 }))).toEqual([
            { value: "62,5", unit: "kg" },
            { value: "8", unit: "reps" },
        ]);
        expect(getSetValues(set({ weight: 0, reps: 1 }))).toEqual([{ value: "1", unit: "rep" }]);
        expect(getSetValues(set({ exercise_type: "duration", duration_seconds: 90, weight: 0 }))).toEqual([{ value: "1:30", unit: "" }]);
        expect(getSetValues(set({ exercise_type: "duration", kind: "drop_set", weight: 0, reps: 5 }))).toEqual([{ value: "5", unit: "reps" }]);
    });

    it("résume les séries d'un exercice (hors supersets)", () => {
        const summary = summarizeSets([
            set({ weight: 60, reps: 10 }),
            set({ weight: 40, reps: 8, kind: "drop_set" }),
            set({ weight: 20, reps: 12, kind: "superset" }),
            set({ weight: 60, reps: 8, set_number: 2 }),
        ]);
        expect(summary).toEqual({ sets: 2, reps: 26, volume: 1400 });
    });

    it("trace le poids max par séance, chronologiquement, avec le premier record atteint", () => {
        const progression = buildProgression(
            [
                { id: 3, performed_at: "2026-12-12T10:00:00Z", sets: [set({ weight: 70 }), set({ weight: 90, kind: "drop_set" })] },
                { id: 2, performed_at: "2026-12-08T10:00:00Z", sets: [set({ weight: 70 }), set({ weight: 65 })] },
                { id: 1, performed_at: "2026-12-05T10:00:00Z", sets: [set({ weight: 60 })] },
            ],
            "reps"
        );
        expect(progression.metric).toBe("weight");
        expect(progression.points.map((p) => [p.sessionId, p.value])).toEqual([
            [1, 60],
            [2, 70],
            [3, 70],
        ]);
        expect(progression.record?.sessionId).toBe(2);
        expect(formatMetric(62.5, "weight")).toBe("62,5 kg");
    });

    it("suit les reps au poids du corps et la durée en cardio", () => {
        const entries = [{ id: 1, performed_at: "2026-12-05T10:00:00Z", sets: [set({ weight: 0, reps: 15, duration_seconds: 120 })] }];
        expect(buildProgression(entries, "reps").points[0].value).toBe(15);
        const cardio = buildProgression(entries, "duration");
        expect([cardio.metric, cardio.points[0].value, formatMetric(120, "duration")]).toEqual(["duration", 120, "2:00"]);
        expect(buildProgression([], "reps").record).toBeNull();
    });
});
