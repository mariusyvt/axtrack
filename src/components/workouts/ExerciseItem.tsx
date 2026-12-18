import Link from "next/link";
import { Check, ChevronRight } from "lucide-react";
import { Exercise } from "@/types/exercise.types";
import { isExerciseCompleted } from "@/utils/workout.utils";

/** Ligne d'exercice dans le détail d'une séance. */
export default function ExerciseItem({ exercise, index }: { exercise: Exercise; index: number }) {
    const count = exercise.sets.length;
    const meta = `${count} série${count > 1 ? "s" : ""}`;
    const completed = isExerciseCompleted(exercise);

    return (
        <Link href={`/exercises/${exercise.id}`} className={`exercise-item ${completed ? "exercise-item--done" : ""}`}>
            <span className="exercise-item__index" aria-hidden="true">
                {completed ? <Check size={16} strokeWidth={3} /> : index + 1}
            </span>
            <span className="exercise-item__text">
                <span className="exercise-item__name">{exercise.name}</span>
                <span className="exercise-item__meta">{meta}</span>
            </span>
            {completed && <span className="visually-hidden">Terminé</span>}
            <ChevronRight className="exercise-item__chevron" size={20} aria-hidden="true" />
        </Link>
    );
}
