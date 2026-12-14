import { DayOfWeek } from "@/types/workout.types";

/** Ordre lundi → dimanche, correspondance `day_of_week` (API) ↔ libellé affiché. */
export const DAYS: { value: DayOfWeek; label: string; short: string }[] = [
    { value: "monday", label: "Lundi", short: "Lun" },
    { value: "tuesday", label: "Mardi", short: "Mar" },
    { value: "wednesday", label: "Mercredi", short: "Mer" },
    { value: "thursday", label: "Jeudi", short: "Jeu" },
    { value: "friday", label: "Vendredi", short: "Ven" },
    { value: "saturday", label: "Samedi", short: "Sam" },
    { value: "sunday", label: "Dimanche", short: "Dim" },
];

export const dayToLabel = (day: DayOfWeek | null | undefined): string =>
    DAYS.find((d) => d.value === day)?.label ?? "";

export const labelToDay = (label: string): DayOfWeek | null =>
    DAYS.find((d) => d.label.toLowerCase() === label.trim().toLowerCase())?.value ?? null;

/** `Date.getDay()` (0 = dimanche) → `day_of_week`. */
export const dateToDay = (date: Date): DayOfWeek => DAYS[(date.getDay() + 6) % 7].value;

export interface WeekDay {
    short: string;
    day: DayOfWeek;
    date: number;
    isToday: boolean;
}

/** Semaine courante, du lundi au dimanche. */
export const getCurrentWeek = (now: Date = new Date()): WeekDay[] => {
    const monday = new Date(now);
    monday.setHours(0, 0, 0, 0);
    monday.setDate(now.getDate() - ((now.getDay() + 6) % 7));

    return DAYS.map((d, i) => {
        const date = new Date(monday);
        date.setDate(monday.getDate() + i);
        return {
            short: d.short,
            day: d.value,
            date: date.getDate(),
            isToday: date.toDateString() === now.toDateString(),
        };
    });
};

/** Prochaine séance planifiée après `today` (jusqu'à la semaine suivante), avec le nombre de jours d'attente. */
export const findNextPlanned = <T extends { day_of_week: DayOfWeek | null }>(
    workouts: T[],
    today: DayOfWeek
): { workout: T; daysAhead: number } | null => {
    const start = DAYS.findIndex((d) => d.value === today);
    for (let daysAhead = 1; daysAhead <= 7; daysAhead++) {
        const day = DAYS[(start + daysAhead) % 7].value;
        const workout = workouts.find((w) => w.day_of_week === day);
        if (workout) return { workout, daysAhead };
    }
    return null;
};
