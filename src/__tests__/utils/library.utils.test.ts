import { describe, expect, it } from "vitest";
import { LibraryExercise } from "@/types/exercise.types";
import { createEmptyExerciseForm } from "@/utils/exercise-form.utils";
import {
    defaultUsage,
    filterLibrarySuggestions,
    formatUsageList,
    normalizeSearch,
    prefillFromUsage,
    selectLibraryExercise,
    unlinkLibraryExercise,
} from "@/utils/library.utils";
import { makeExercise, row, supersetRow } from "../fixtures";

const usage = (exercise_id: number, workout: string, split = "PPL") => ({
    exercise_id,
    workout: { id: exercise_id * 10, name: workout, split: { id: 1, name: split } },
});

const lib = (id: number, name: string, usages = [usage(id, "Lower")]): LibraryExercise => ({
    id,
    name,
    type: "reps",
    usages,
    last_performed_at: null,
    created_at: "",
    updated_at: "",
});

describe("bibliothèque d'exercices", () => {
    const library = [lib(1, "Hack squat"), lib(2, "Squat"), lib(3, "Développé couché"), lib(4, "Squat bulgare")];

    it("normalise accents, casse et espaces", () => {
        expect(normalizeSearch("  Développé   COUCHÉ ")).toBe("developpe couche");
    });

    it("suggère les exercices qui contiennent la saisie, ceux qui commencent par elle d'abord", () => {
        expect(filterLibrarySuggestions(library, "squat").map((e) => e.name)).toEqual(["Squat", "Squat bulgare", "Hack squat"]);
        expect(filterLibrarySuggestions(library, "devel").map((e) => e.id)).toEqual([3]);
        expect(filterLibrarySuggestions(library, "  ")).toEqual([]);
        expect(filterLibrarySuggestions(library, "squat", 1)).toHaveLength(1);
    });

    it("liste les séances qui utilisent l'exercice, sans doublon ni l'exercice courant", () => {
        const usages = [usage(1, "Lower"), usage(2, "Jambes"), usage(3, "Lower")];
        expect(formatUsageList(usages)).toBe("Lower, Jambes");
        expect(formatUsageList(usages, 2)).toBe("Lower");
        expect(defaultUsage(lib(9, "X", usages))?.exercise_id).toBe(3);
        expect(defaultUsage(lib(9, "X", []))).toBeNull();
    });

    it("relie le formulaire à l'exercice choisi puis le détache", () => {
        const selected = selectLibraryExercise({ ...createEmptyExerciseForm(), name: "squ" }, { ...lib(2, "Squat"), type: "duration" });
        expect(selected).toMatchObject({ name: "Squat", type: "duration", libraryExerciseId: 2, sets: "" });
        expect(unlinkLibraryExercise(selected)).toMatchObject({ name: "Squat", libraryExerciseId: null });
    });

    it("pré-remplit séries, repos et techniques sans les réglages partagés", () => {
        const form = selectLibraryExercise(createEmptyExerciseForm(), lib(2, "Squat"));
        const source = makeExercise({
            name: "Ancien nom",
            rest_seconds: 120,
            sets: [row(1, 100, 8), row(2, 100, 8)],
            drop_sets: [row(1, 60, 6), row(2, 60, 6)],
            supersets: [supersetRow("Fentes", 1, 20, 10)],
            settings: [
                {
                    id: 1,
                    library_exercise_id: 2,
                    name: "Réglage Banc",
                    type: "int",
                    int_value: 3,
                    string_value: null,
                    enabled: true,
                    created_at: "",
                    updated_at: "",
                },
            ],
        });
        const filled = prefillFromUsage(form, source);
        expect(filled).toMatchObject({
            name: "Squat",
            libraryExerciseId: 2,
            sets: "2",
            weight: "100",
            reps: "8",
            rest: "2:00",
            dropEnabled: true,
            dropWeight: "60",
            supersets: [{ name: "Fentes", weight: "20", reps: "10" }],
        });
        expect(filled.supersets[0]).not.toHaveProperty("originalName");
        expect(filled.settings["Réglage Banc"].enabled).toBe(false);
    });
});
