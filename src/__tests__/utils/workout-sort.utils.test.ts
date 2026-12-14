import { describe, expect, it } from "vitest";
import { isWorkoutSort, sortWorkouts } from "@/utils/workout-sort.utils";
import { WorkoutSummary } from "@/types/workout.types";

const w = (id: number, over: Partial<WorkoutSummary>): WorkoutSummary => ({
    id,
    user_id: "u",
    split_id: 1,
    category_id: 1,
    name: `S${id}`,
    day_of_week: null,
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
    category: { id: 1, name: "Force" },
    exercise_count: 0,
    ...over,
});

const ids = (list: WorkoutSummary[]) => list.map((x) => x.id);

describe("sortWorkouts", () => {
    const list = [
        w(1, { name: "Pull", day_of_week: "friday", updated_at: "2026-03-01T00:00:00Z", created_at: "2026-01-03T00:00:00Z", category: { id: 2, name: "Hypertrophie" } }),
        w(2, { name: "jambes", day_of_week: null, updated_at: "2026-05-01T00:00:00Z", created_at: "2026-01-01T00:00:00Z" }),
        w(3, { name: "Push", day_of_week: "monday", updated_at: "2026-02-01T00:00:00Z", created_at: "2026-01-02T00:00:00Z", category: { id: 3, name: "Cardio" } }),
    ];

    it("jour : lundi → dimanche, sans jour à la fin", () => expect(ids(sortWorkouts(list, "day"))).toEqual([3, 1, 2]));
    it("dernière modification d'abord", () => expect(ids(sortWorkouts(list, "updated"))).toEqual([2, 1, 3]));
    it("création la plus récente d'abord", () => expect(ids(sortWorkouts(list, "created"))).toEqual([1, 3, 2]));
    it("nom sans tenir compte de la casse", () => expect(ids(sortWorkouts(list, "name"))).toEqual([2, 1, 3]));
    it("catégorie puis nom", () => expect(ids(sortWorkouts(list, "category"))).toEqual([3, 2, 1]));
    it("ne modifie pas la liste d'origine", () => {
        sortWorkouts(list, "name");
        expect(ids(list)).toEqual([1, 2, 3]);
    });
});

it("isWorkoutSort valide les valeurs sauvegardées", () => {
    expect(isWorkoutSort("updated")).toBe(true);
    expect(isWorkoutSort("nope")).toBe(false);
    expect(isWorkoutSort(null)).toBe(false);
});
