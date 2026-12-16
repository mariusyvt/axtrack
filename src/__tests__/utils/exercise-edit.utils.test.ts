import { describe, expect, it } from "vitest";
import { buildExerciseEditPlan, exerciseToForm } from "@/utils/exercise-edit.utils";
import { ExerciseSetting } from "@/types/exercise.types";
import { makeExercise, row, supersetRow } from "../fixtures";

const setting = (partial: Partial<ExerciseSetting>): ExerciseSetting => ({
    id: 50,
    library_exercise_id: 1,
    name: "Réglage Banc",
    type: "int",
    int_value: 4,
    string_value: null,
    enabled: true,
    created_at: "",
    updated_at: "",
    ...partial,
});

const base = () =>
    makeExercise({
        sets: [row(1, 100, 8), row(2, 100, 8)],
        drop_set_enabled: true,
        drop_sets: [row(1, 70, 10), row(2, 70, 10)],
        supersets: [supersetRow("Fentes", 1, 20, 12), supersetRow("Fentes", 2, 20, 12)],
        settings: [setting({}), setting({ id: 51, name: "Réglage Prise", type: "string", int_value: null, string_value: "Large" })],
    });

describe("exerciseToForm", () => {
    it("pré-remplit le formulaire depuis l'exercice", () => {
        const form = exerciseToForm(base());
        expect(form.name).toBe("Squat");
        expect(form.dropEnabled).toBe(true);
        expect([form.dropWeight, form.dropReps]).toEqual(["70", "10"]);
        expect(form.supersets).toEqual([{ name: "Fentes", originalName: "Fentes", weight: "20", reps: "12" }]);
        expect(form.settings["Réglage Banc"]).toEqual({ enabled: true, value: 4 });
        expect(form.gripEnabled).toBe(true);
        expect(form.grip).toBe("Large");
    });
});

describe("buildExerciseEditPlan", () => {
    it("ne fait rien si rien n'a changé", () => {
        const ex = base();
        expect(buildExerciseEditPlan(ex, exerciseToForm(ex))).toEqual({ ops: [] });
    });

    it("renomme l'exercice et le superset", () => {
        const ex = base();
        const form = exerciseToForm(ex);
        form.name = "Squat barre";
        form.supersets[0].name = "Fentes bulgares";
        const { ops } = buildExerciseEditPlan(ex, form);
        expect(ops).toEqual([
            { type: "patch-exercise", payload: { name: "Squat barre" } },
            { type: "patch-row", kind: "supersets", rowId: ex.supersets[0].id, payload: { name: "Fentes bulgares" } },
        ]);
    });

    it("échange deux noms de supersets via un nom temporaire (sans tenir compte de la casse)", () => {
        const ex = makeExercise({
            sets: [row(1, 100, 8)],
            supersets: [supersetRow("Fentes", 1, 20, 12), supersetRow("Pompes", 1, 0, 15)],
        });
        const [fentes, pompes] = ex.supersets;
        const form = exerciseToForm(ex);
        form.supersets[0].name = "pompes";
        form.supersets[1].name = "Fentes";
        const { ops } = buildExerciseEditPlan(ex, form);
        expect(ops).toEqual([
            { type: "patch-row", kind: "supersets", rowId: fentes.id, payload: { name: `__axtrack_tmp_${fentes.id}` } },
            { type: "patch-row", kind: "supersets", rowId: pompes.id, payload: { name: `__axtrack_tmp_${pompes.id}` } },
            { type: "patch-row", kind: "supersets", rowId: fentes.id, payload: { name: "pompes" } },
            { type: "patch-row", kind: "supersets", rowId: pompes.id, payload: { name: "Fentes" } },
        ]);
    });

    it("renomme en chaîne sans conflit et change la casse directement", () => {
        const ex = makeExercise({
            sets: [row(1, 100, 8)],
            supersets: [supersetRow("A", 1, 20, 12), supersetRow("B", 1, 0, 15)],
        });
        const [a, b] = ex.supersets;
        const form = exerciseToForm(ex);
        form.supersets[0].name = "B";
        form.supersets[1].name = "C";
        expect(buildExerciseEditPlan(ex, form).ops).toEqual([
            { type: "patch-row", kind: "supersets", rowId: a.id, payload: { name: `__axtrack_tmp_${a.id}` } },
            { type: "patch-row", kind: "supersets", rowId: b.id, payload: { name: "C" } },
            { type: "patch-row", kind: "supersets", rowId: a.id, payload: { name: "B" } },
        ]);

        const caseOnly = exerciseToForm(ex);
        caseOnly.supersets[0].name = "a";
        expect(buildExerciseEditPlan(ex, caseOnly).ops).toEqual([
            { type: "patch-row", kind: "supersets", rowId: a.id, payload: { name: "a" } },
        ]);
    });

    it("désactive le dégressif en supprimant les drop sets", () => {
        const ex = base();
        const form = exerciseToForm(ex);
        form.dropEnabled = false;
        const { ops } = buildExerciseEditPlan(ex, form);
        expect(ops).toEqual(ex.drop_sets.map((r) => ({ type: "delete-row", kind: "drop-sets", rowId: r.id })));
    });

    it("active le dégressif avec une ligne par série", () => {
        const ex = makeExercise({ sets: [row(1, 100, 8), row(2, 100, 8), row(3, 100, 8)] });
        const form = exerciseToForm(ex);
        form.dropEnabled = true;
        form.dropWeight = "62,5";
        form.dropReps = "10";
        const { ops } = buildExerciseEditPlan(ex, form);
        expect(ops).toHaveLength(3);
        expect(ops![0]).toEqual({ type: "add-row", kind: "drop-sets", payload: { weight: 62.5, reps: 10 } });
    });

    it("met à jour les valeurs du dégressif sur chaque ligne", () => {
        const ex = base();
        const form = exerciseToForm(ex);
        form.dropWeight = "60";
        const { ops } = buildExerciseEditPlan(ex, form);
        expect(ops).toEqual(
            ex.drop_sets.map((r) => ({ type: "patch-row", kind: "drop-sets", rowId: r.id, payload: { weight: 60 } })),
        );
    });

    it("supprime un superset retiré et crée un nouveau superset", () => {
        const ex = base();
        const form = exerciseToForm(ex);
        form.supersets = [{ name: "Pompes", weight: "0", reps: "15" }];
        const { ops } = buildExerciseEditPlan(ex, form);
        expect(ops).toEqual([
            ...ex.supersets.map((r) => ({ type: "delete-row", kind: "supersets", rowId: r.id })),
            { type: "add-row", kind: "supersets", payload: { name: "Pompes", weight: 0, reps: 15 } },
            { type: "add-row", kind: "supersets", payload: { name: "Pompes", weight: 0, reps: 15 } },
        ]);
    });

    it("crée, modifie et désactive les réglages", () => {
        const ex = base();
        const form = exerciseToForm(ex);
        form.settings["Réglage Banc"].value = 6;
        form.settings["Réglage Assise"] = { enabled: true, value: 2 };
        form.gripEnabled = false;
        const { ops } = buildExerciseEditPlan(ex, form);
        expect(ops).toEqual([
            { type: "patch-setting", settingId: 50, payload: { enabled: true, int_value: 6 } },
            { type: "create-setting", payload: { name: "Réglage Assise", type: "int", int_value: 2 } },
            { type: "patch-setting", settingId: 51, payload: { enabled: false } },
        ]);
    });

    it("refuse un nom vide", () => {
        const ex = base();
        const form = exerciseToForm(ex);
        form.name = "  ";
        expect(buildExerciseEditPlan(ex, form).error).toBeDefined();
    });

    it("ajoute, modifie et retire le temps de repos", () => {
        const ex = makeExercise({ rest_seconds: 120 });
        const form = exerciseToForm(ex);
        expect(form.rest).toBe("2:00");

        form.rest = "3:00";
        expect(buildExerciseEditPlan(ex, form).ops).toEqual([{ type: "patch-exercise", payload: { rest_seconds: 180 } }]);

        form.rest = "";
        expect(buildExerciseEditPlan(ex, form).ops).toEqual([{ type: "patch-exercise", payload: { rest_seconds: null } }]);

        expect(exerciseToForm(makeExercise()).rest).toBe("");
    });
});
