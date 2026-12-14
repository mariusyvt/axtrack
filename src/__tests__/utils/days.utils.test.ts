import { describe, expect, it } from "vitest";
import { DAYS, dateToDay, dayToLabel, findNextPlanned, getCurrentWeek, labelToDay } from "@/utils/days.utils";

describe("days.utils", () => {
    it("convertit day_of_week ↔ libellé français", () => {
        expect(dayToLabel("monday")).toBe("Lundi");
        expect(dayToLabel("sunday")).toBe("Dimanche");
        expect(dayToLabel(null)).toBe("");
        expect(labelToDay("Mercredi")).toBe("wednesday");
        expect(labelToDay(" samedi ")).toBe("saturday");
        expect(labelToDay("Sélectionner un jour")).toBeNull();
    });

    it("fait l'aller-retour pour les 7 jours, du lundi au dimanche", () => {
        expect(DAYS.map((d) => d.value)).toEqual([
            "monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday",
        ]);
        DAYS.forEach((d) => expect(labelToDay(dayToLabel(d.value))).toBe(d.value));
    });

    it("dateToDay gère le dimanche (getDay() = 0)", () => {
        expect(dateToDay(new Date(2025, 0, 5))).toBe("sunday");
        expect(dateToDay(new Date(2025, 0, 6))).toBe("monday");
    });

    it("getCurrentWeek commence le lundi et marque aujourd'hui", () => {
        const week = getCurrentWeek(new Date(2025, 0, 8, 15, 30)); // mercredi 8 janvier 2025
        expect(week.map((d) => d.short)).toEqual(["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"]);
        expect(week.map((d) => d.date)).toEqual([6, 7, 8, 9, 10, 11, 12]);
        expect(week.filter((d) => d.isToday).map((d) => d.day)).toEqual(["wednesday"]);
    });

    it("getCurrentWeek un dimanche reste dans la semaine précédant ce dimanche", () => {
        const week = getCurrentWeek(new Date(2025, 0, 12));
        expect(week[0].date).toBe(6);
        expect(week[6].isToday).toBe(true);
    });
});

describe("findNextPlanned", () => {
    const workouts = [
        { id: 1, day_of_week: "monday" as const },
        { id: 2, day_of_week: "thursday" as const },
        { id: 3, day_of_week: null },
    ];

    it("trouve la prochaine séance, en passant à la semaine suivante si besoin", () => {
        expect(findNextPlanned(workouts, "tuesday")).toEqual({ workout: workouts[1], daysAhead: 2 });
        expect(findNextPlanned(workouts, "friday")).toEqual({ workout: workouts[0], daysAhead: 3 });
        expect(findNextPlanned(workouts, "monday")).toEqual({ workout: workouts[1], daysAhead: 3 });
    });

    it("renvoie la même séance la semaine suivante si c'est la seule", () => {
        expect(findNextPlanned([workouts[0]], "monday")).toEqual({ workout: workouts[0], daysAhead: 7 });
        expect(findNextPlanned([workouts[2]], "monday")).toBeNull();
    });
});
