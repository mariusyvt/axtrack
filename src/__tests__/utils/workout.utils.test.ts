import { describe, expect, it } from "vitest";
import {
    computeWorkoutTotals,
    getActiveIndex,
    getSupersetNames,
    groupSetsByNumber,
    isExerciseCompleted,
} from "@/utils/workout.utils";
import { clearAllCheckedSets, writeCheckedSets } from "@/utils/storage.utils";
import { makeExercise, row, supersetRow } from "../fixtures";

describe("computeWorkoutTotals", () => {
    it("additionne poids × reps et reps sur séries, drop sets et supersets", () => {
        const squat = makeExercise({
            sets: [row(1, 100, 8), row(2, 100, 8)], // 1600 kg, 16 reps
            drop_sets: [row(1, 70, 10), row(2, 70, 10)], // 1400 kg, 20 reps
            supersets: [supersetRow("Fentes", 1, 20, 12), supersetRow("Fentes", 2, 20, 12)], // 480 kg, 24 reps
        });
        const curl = makeExercise({ id: 2, sets: [row(1, 12.5, 10)] }); // 125 kg, 10 reps

        expect(computeWorkoutTotals([squat, curl])).toEqual({ totalWeight: 3605, volume: 70 });
    });

    it("arrondit à 2 décimales et accepte les poids renvoyés en texte (Decimal)", () => {
        const ex = makeExercise({ sets: [row(1, "33.33" as unknown as number, 3)] });
        expect(computeWorkoutTotals([ex])).toEqual({ totalWeight: 99.99, volume: 3 });
        expect(computeWorkoutTotals([makeExercise({ sets: [row(1, 0.1, 3)] })]).totalWeight).toBe(0.3);
    });

    it("renvoie 0 pour une séance vide", () => {
        expect(computeWorkoutTotals([])).toEqual({ totalWeight: 0, volume: 0 });
    });
});

describe("groupSetsByNumber", () => {
    it("associe drop set et supersets de même set_number, triés par numéro", () => {
        const s1 = row(1, 100, 8);
        const s2 = row(2, 100, 8);
        const d1 = row(1, 70, 10);
        const fentes2 = supersetRow("Fentes", 2, 20, 12);
        const abdos2 = supersetRow("Abdos", 2, 0, 20);
        const fentes1 = supersetRow("Fentes", 1, 20, 12);

        const groups = groupSetsByNumber({ sets: [s2, s1], drop_sets: [d1], supersets: [fentes2, abdos2, fentes1] });

        expect(groups).toHaveLength(2);
        expect(groups[0]).toEqual({ setNumber: 1, set: s1, dropSet: d1, supersets: [fentes1] });
        expect(groups[1].setNumber).toBe(2);
        expect(groups[1].dropSet).toBeNull();
        expect(groups[1].supersets.map((s) => s.name)).toEqual(["Abdos", "Fentes"]);
    });

    it("renvoie les noms de supersets distincts", () => {
        const ex = makeExercise({
            supersets: [supersetRow("Fentes", 1, 0, 0), supersetRow("Abdos", 1, 0, 0), supersetRow("Fentes", 2, 0, 0)],
        });
        expect(getSupersetNames(ex)).toEqual(["Abdos", "Fentes"]);
    });

    it("la série active est la première non cochée", () => {
        const groups = groupSetsByNumber({ sets: [row(1, 0, 0), row(2, 0, 0), row(3, 0, 0)], drop_sets: [], supersets: [] });
        const ids = groups.map((g) => g.set.id);
        expect(getActiveIndex(groups, new Set())).toBe(0);
        expect(getActiveIndex(groups, new Set([ids[0]]))).toBe(1);
        expect(getActiveIndex(groups, new Set([ids[0], ids[2]]))).toBe(1);
        expect(getActiveIndex(groups, new Set(ids))).toBe(-1);
    });
});

describe("isExerciseCompleted", () => {
    const exercise = makeExercise({ id: 4, sets: [row(1, 20, 10), row(2, 20, 10)] });
    const [a, b] = exercise.sets.map((s) => s.id);

    it("vrai seulement quand toutes les séries sont cochées", () => {
        clearAllCheckedSets();
        expect(isExerciseCompleted(exercise)).toBe(false);
        writeCheckedSets(4, [a]);
        expect(isExerciseCompleted(exercise)).toBe(false);
        writeCheckedSets(4, [a, b]);
        expect(isExerciseCompleted(exercise)).toBe(true);
        clearAllCheckedSets();
    });

    it("faux sans série", () => {
        expect(isExerciseCompleted(makeExercise({ id: 5 }))).toBe(false);
    });
});
