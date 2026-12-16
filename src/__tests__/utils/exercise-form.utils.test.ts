import { describe, expect, it } from "vitest";
import {
    buildExercisePayload,
    canSubmitExerciseForm,
    createEmptyExerciseForm,
    ExerciseFormState,
    parseRestInput,
    validateSupersets,
} from "@/utils/exercise-form.utils";

const form = (patch: Partial<ExerciseFormState> = {}): ExerciseFormState => ({
    ...createEmptyExerciseForm(),
    name: "Squat",
    sets: "4",
    weight: "100",
    reps: "8",
    ...patch,
});

describe("canSubmitExerciseForm", () => {
    it("n'active « Créer » que si nom, sets, poids et reps sont remplis", () => {
        expect(canSubmitExerciseForm(createEmptyExerciseForm())).toBe(false);
        expect(canSubmitExerciseForm(form({ reps: "" }))).toBe(false);
        expect(canSubmitExerciseForm(form({ name: "   " }))).toBe(false);
        expect(canSubmitExerciseForm(form())).toBe(true);
    });
});

describe("buildExercisePayload", () => {
    it("construit le payload minimal (l'API génère sets.count séries)", () => {
        expect(buildExercisePayload(form({ name: "  Squat  " }))).toEqual({
            payload: { name: "Squat", type: "reps", sets: { count: 4, weight: 100, reps: 8 } },
        });
    });

    it("payload complet : dégressif (count = sets), supersets, réglages activés, prise", () => {
        const base = createEmptyExerciseForm();
        const result = buildExercisePayload(
            form({
                weight: "62,5",
                dropEnabled: true,
                dropWeight: "70",
                dropReps: "10",
                supersets: [{ name: " Fentes ", weight: "20", reps: "12" }],
                gripEnabled: true,
                grip: " Large ",
                settings: {
                    ...base.settings,
                    "Réglage Banc": { enabled: true, value: 4 },
                    "Réglage Poulie": { enabled: false, value: 7 },
                },
            })
        );

        expect(result.error).toBeUndefined();
        expect(result.payload).toEqual({
            name: "Squat",
            type: "reps",
            sets: { count: 4, weight: 62.5, reps: 8 },
            drop_sets: { count: 4, weight: 70, reps: 10 },
            supersets: [{ name: "Fentes", weight: 20, reps: 12 }],
            settings: [
                { name: "Réglage Banc", type: "int", int_value: 4 },
                { name: "Réglage Prise", type: "string", string_value: "Large" },
            ],
        });
    });

    it("n'envoie pas drop_sets si le dégressif est désactivé, même avec des valeurs", () => {
        const { payload } = buildExercisePayload(form({ dropEnabled: false, dropWeight: "50", dropReps: "5" }));
        expect(payload).not.toHaveProperty("drop_sets");
        expect(payload).not.toHaveProperty("settings");
        expect(payload).not.toHaveProperty("supersets");
    });

    it("respecte les limites de l'API", () => {
        expect(buildExercisePayload(form({ sets: "0" })).error).toMatch(/entre 1 et 50/);
        expect(buildExercisePayload(form({ sets: "51" })).error).toMatch(/entre 1 et 50/);
        expect(buildExercisePayload(form({ sets: "50" })).payload?.sets?.count).toBe(50);
        const cardio = { name: "Pompes", type: "duration" as const };
        expect(buildExercisePayload(form({ ...cardio, sets: "999" })).payload?.sets?.count).toBe(999);
        expect(buildExercisePayload(form({ ...cardio, sets: "1000" })).error).toMatch(/entre 1 et 999/);
        expect(buildExercisePayload(form({ weight: "10000" })).error).toMatch(/poids invalide/);
        expect(buildExercisePayload(form({ weight: "9999,99" })).payload?.sets?.weight).toBe(9999.99);
        expect(buildExercisePayload(form({ reps: "1001" })).error).toMatch(/reps invalide/);
        expect(buildExercisePayload(form({ reps: "0" })).payload?.sets?.reps).toBe(0);
        expect(buildExercisePayload(form({ name: "x".repeat(101) })).error).toMatch(/100 caractères/);
    });

    it("exige les valeurs du dégressif et de la prise quand ils sont activés", () => {
        expect(buildExercisePayload(form({ dropEnabled: true })).error).toMatch(/dégressif/);
        expect(buildExercisePayload(form({ gripEnabled: true, grip: " " })).error).toMatch(/type de prise/);
    });
});

describe("exercice en durée", () => {
    const duration = (patch: Partial<ExerciseFormState> = {}) =>
        form({ name: "Planche", type: "duration", weight: "", reps: "", duration: "1:30", ...patch });

    it("« Créer » actif avec seulement nom et séries (poids et durée optionnels)", () => {
        expect(canSubmitExerciseForm(duration())).toBe(true);
        expect(canSubmitExerciseForm(duration({ duration: "" }))).toBe(true);
        expect(canSubmitExerciseForm(duration({ duration: "", sets: "" }))).toBe(false);
    });

    it("durée vide → 0 seconde", () => {
        expect(buildExercisePayload(duration({ duration: "" })).payload?.sets?.duration_seconds).toBe(0);
        expect(buildExercisePayload(duration({ duration: "0:00" })).payload?.sets?.duration_seconds).toBe(0);
    });

    it("poids optionnel (0 par défaut), durée en secondes", () => {
        expect(buildExercisePayload(duration())).toEqual({
            payload: { name: "Planche", type: "duration", sets: { count: 4, weight: 0, duration_seconds: 90 } },
        });
        expect(buildExercisePayload(duration({ weight: "10" })).payload?.sets?.weight).toBe(10);
    });

    it("ignore dégressif et supersets", () => {
        const result = buildExercisePayload(
            duration({ dropEnabled: true, dropWeight: "1", dropReps: "1", supersets: [{ name: "X", weight: "1", reps: "1" }] })
        );
        expect(result.payload?.drop_sets).toBeUndefined();
        expect(result.payload?.supersets).toBeUndefined();
    });
});

describe("validateSupersets", () => {
    it("exige tous les champs", () => {
        expect(validateSupersets([{ name: "Fentes", weight: "", reps: "12" }])).toBe(
            "Veuillez remplir tous les champs pour chaque superset"
        );
    });

    it("refuse les noms en double (insensible à la casse) et plus de 5 supersets", () => {
        expect(
            validateSupersets([
                { name: "Fentes", weight: "20", reps: "12" },
                { name: "fentes ", weight: "10", reps: "10" },
            ])
        ).toMatch(/uniques/);
        const six = Array.from({ length: 6 }, (_, i) => ({ name: `S${i}`, weight: "1", reps: "1" }));
        expect(validateSupersets(six)).toMatch(/5 supersets maximum/);
        expect(validateSupersets(six.slice(0, 5))).toBeNull();
    });
});

describe("temps de repos", () => {
    it("parseRestInput : vide = pas de repos, m:ss en secondes, limites", () => {
        expect(parseRestInput("")).toEqual({ value: null });
        expect(parseRestInput("3:00")).toEqual({ value: 180 });
        expect(parseRestInput("0:45")).toEqual({ value: 45 });
        expect(parseRestInput("0:00")).toHaveProperty("error");
        expect(parseRestInput("61:00")).toHaveProperty("error");
    });

    it("ajoute rest_seconds au payload seulement s'il est renseigné", () => {
        expect(buildExercisePayload(form({ rest: "1:30" }))).toEqual({
            payload: { name: "Squat", type: "reps", rest_seconds: 90, sets: { count: 4, weight: 100, reps: 8 } },
        });
        expect(buildExercisePayload(form()).payload).not.toHaveProperty("rest_seconds");
        expect(buildExercisePayload(form({ rest: "0:00" }))).toHaveProperty("error");
    });
});

describe("exercice de la bibliothèque", () => {
    it("envoie library_exercise_id sans nom, type ni réglages", () => {
        const result = buildExercisePayload(
            form({ libraryExerciseId: 5, dropEnabled: true, dropWeight: "60", dropReps: "6", gripEnabled: true, grip: "Large" })
        );
        expect(result).toEqual({
            payload: {
                library_exercise_id: 5,
                sets: { count: 4, weight: 100, reps: 8 },
                drop_sets: { count: 4, weight: 60, reps: 6 },
            },
        });
    });

    it("exercice en durée", () => {
        expect(buildExercisePayload(form({ libraryExerciseId: 2, type: "duration", reps: "", duration: "1:00" }))).toEqual({
            payload: { library_exercise_id: 2, sets: { count: 4, weight: 100, duration_seconds: 60 } },
        });
    });
});
