import { Exercise, ExerciseSet, SupersetSet } from "@/types/exercise.types";

const ts = { created_at: "2025-01-01T10:00:00.000Z", updated_at: "2025-01-01T10:00:00.000Z" };
let nextId = 1;

export const row = (set_number: number, weight: number, reps: number): ExerciseSet => ({
    id: nextId++,
    exercise_id: 1,
    set_number,
    weight,
    reps,
    ...ts,
});

export const supersetRow = (name: string, set_number: number, weight: number, reps: number): SupersetSet => ({
    ...row(set_number, weight, reps),
    name,
});

export const makeExercise = (partial: Partial<Exercise> = {}): Exercise => ({
    id: 1,
    workout_id: 1,
    library_exercise_id: 1,
    name: "Squat",
    type: "reps",
    position: 0,
    drop_set_enabled: false,
    completed: false,
    rest_seconds: null,
    sets: [],
    drop_sets: [],
    supersets: [],
    settings: [],
    ...ts,
    ...partial,
});
