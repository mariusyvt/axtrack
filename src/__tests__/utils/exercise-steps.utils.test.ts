import { describe, expect, it } from "vitest";
import { createEmptyExerciseForm, ExerciseFormState } from "@/utils/exercise-form.utils";
import { canContinueExerciseStep, getExerciseSteps, skipExerciseStep, validateExerciseStep } from "@/utils/exercise-steps.utils";

const form = (patch: Partial<ExerciseFormState> = {}): ExerciseFormState => ({
    ...createEmptyExerciseForm(),
    name: "Squat",
    sets: "4",
    weight: "100",
    reps: "8",
    ...patch,
});

describe("création d'exercice par étapes", () => {
    it("pas d'étape techniques pour un exercice en durée", () => {
        expect(getExerciseSteps("reps")).toEqual(["identity", "sets", "techniques", "settings"]);
        expect(getExerciseSteps("duration")).toEqual(["identity", "sets", "settings"]);
    });

    it("pas d'étape réglages pour un exercice de la bibliothèque (réglages partagés)", () => {
        expect(getExerciseSteps("reps", true)).toEqual(["identity", "sets", "techniques"]);
        expect(getExerciseSteps("duration", true)).toEqual(["identity", "sets"]);
    });

    it("« Suivant » exige le nom puis les valeurs des séries", () => {
        expect(canContinueExerciseStep("identity", form({ name: " " }))).toBe(false);
        expect(canContinueExerciseStep("identity", form({ sets: "" }))).toBe(true);
        expect(canContinueExerciseStep("sets", form({ reps: "" }))).toBe(false);
        expect(canContinueExerciseStep("techniques", form())).toBe(true);
    });

    it("valide l'étape courante sans bloquer sur les étapes suivantes", () => {
        const incomplete = form({ dropEnabled: true, gripEnabled: true });
        expect(validateExerciseStep("identity", form({ name: "" }))).not.toBeNull();
        expect(validateExerciseStep("sets", incomplete)).toBeNull();
        expect(validateExerciseStep("sets", form({ sets: "0" }))).not.toBeNull();
        expect(validateExerciseStep("sets", form({ rest: "0:00" }))).not.toBeNull();
        expect(validateExerciseStep("techniques", incomplete)).not.toBeNull();
        expect(validateExerciseStep("settings", form({ gripEnabled: true }))).not.toBeNull();
        expect(validateExerciseStep("settings", form({ rest: "2:00" }))).toBeNull();
    });

    it("passer une étape vide ses champs", () => {
        expect(skipExerciseStep("techniques")).toMatchObject({ dropEnabled: false, supersets: [] });
        expect(skipExerciseStep("identity")).toEqual({});
    });
});
