import Link from "next/link";
import { CalendarClock, ChevronRight, Dumbbell } from "lucide-react";
import { WorkoutSummary } from "@/types/workout.types";
import { dayToLabel } from "@/utils/days.utils";

const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? "s" : ""}`;

/** Séance du jour : même carte que le jour de repos, avec le nom de la séance. */
export function TodayCard({ workout }: { workout: WorkoutSummary }) {
    return (
        <Link href={`/workouts/${workout.id}`} className="card card--padded rest-card rest-card--link">
            <span className="rest-card__eyebrow">Aujourd&apos;hui</span>
            <span className="rest-card__title">{workout.name}</span>
            <span className="rest-card__next">
                <Dumbbell size={16} aria-hidden="true" />
                <span>{plural(workout.exercise_count, "exercice")}</span>
                <ChevronRight size={16} aria-hidden="true" />
            </span>
        </Link>
    );
}

interface RestDayCardProps {
    next: { workout: WorkoutSummary; daysAhead: number } | null;
}

/** Aucun entraînement aujourd'hui : repos, et rappel de la prochaine séance planifiée. */
export function RestDayCard({ next }: RestDayCardProps) {
    return (
        <div className="card card--padded rest-card">
            <span className="rest-card__eyebrow">Aujourd&apos;hui</span>
            <p className="rest-card__title">Jour de repos</p>
            {next ? (
                <Link href={`/workouts/${next.workout.id}`} className="rest-card__next">
                    <CalendarClock size={16} aria-hidden="true" />
                    <span>
                        {next.daysAhead === 1 ? "Demain" : dayToLabel(next.workout.day_of_week)} :{" "}
                        <strong>{next.workout.name}</strong>
                    </span>
                    <ChevronRight size={16} aria-hidden="true" />
                </Link>
            ) : (
                <p className="hint">Aucune séance planifiée cette semaine</p>
            )}
        </div>
    );
}
