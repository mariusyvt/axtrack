import { Exercise } from "@/types/exercise.types";

export type DayOfWeek =
    | "monday"
    | "tuesday"
    | "wednesday"
    | "thursday"
    | "friday"
    | "saturday"
    | "sunday";

export interface Category {
    id: number;
    name: string;
}

export interface Workout {
    id: number;
    user_id: string;
    split_id: number;
    category_id: number;
    name: string;
    day_of_week: DayOfWeek | null;
    created_at: string;
    updated_at: string;
    category: Category;
}

/** Élément de `GET /workouts`. */
export interface WorkoutSummary extends Workout {
    exercise_count: number;
}

/** `GET /workouts/:id` : séance complète avec ses exercices triés par position. */
export interface WorkoutDetail extends Workout {
    exercises: Exercise[];
}

export interface WorkoutPayload {
    name: string;
    category_id: number;
    day_of_week: DayOfWeek | null;
}
