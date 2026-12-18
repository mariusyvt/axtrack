"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ChevronRight, Ellipsis, Pencil, Trash } from "lucide-react";
import { deleteWorkout } from "@/api/services/workout.service";
import { getErrorMessage } from "@/api/config/api.config";
import { useWorkout } from "@/hooks/useWorkout";
import { useWorkoutSession } from "@/hooks/useWorkoutSession";
import { useLastSession } from "@/hooks/useSessionHistory";
import { useFeedback } from "@/hooks/useFeedback";
import { invalidateWorkoutsCache } from "@/hooks/useWorkouts";
import { clearAllCheckedSets } from "@/utils/storage.utils";
import { isExerciseCompleted } from "@/utils/workout.utils";
import { hapticTap } from "@/utils/haptics.utils";
import PageHeader from "@/components/ui/PageHeader";
import Section from "@/components/ui/Section";
import OptionsSheet from "@/components/ui/OptionsSheet";
import AddButton from "@/components/ui/AddButton";
import SessionCard from "@/components/workouts/SessionCard";
import ExerciseItem from "@/components/workouts/ExerciseItem";
import LastWorkoutSessionCard from "@/components/workouts/LastWorkoutSessionCard";
import EmptyState from "@/components/ui/EmptyState";
import ErrorState from "@/components/ui/ErrorState";
import Loader from "@/components/Loader";

export default function WorkoutDetailPage() {
    const router = useRouter();
    const workoutId = Number(useParams<{ workoutId: string }>().workoutId);
    const { workout, loading, error, refresh } = useWorkout(workoutId);
    const lastSession = useLastSession(workoutId);
    const { session, start, finish, resume, clear, isRunning } = useWorkoutSession();
    const { confirm, alert, toast } = useFeedback();
    const [menuOpen, setMenuOpen] = useState(false);

    const running = isRunning(workoutId);

    // Retour depuis le récapitulatif sans valider : le chrono reprend.
    useEffect(() => {
        if (running && session?.endedAt) resume();
    }, [running, session?.endedAt, resume]);

    const handleStart = async () => {
        if (session && !running) {
            const ok = await confirm({
                title: "Séance en cours",
                message: "Une autre séance est déjà en cours. Voulez-vous la remplacer ?",
                confirmLabel: "Remplacer",
                destructive: true,
            });
            if (!ok) return;
            clearAllCheckedSets();
        }
        hapticTap();
        start(workoutId);
    };

    const handleFinish = async () => {
        const ok = await confirm({
            title: "Confirmation",
            message: "Voulez-vous vraiment terminer la séance ?",
            confirmLabel: "Terminer",
        });
        if (!ok) return;
        finish();
        router.push(`/workouts/${workoutId}/finish`);
    };

    const handleDelete = async () => {
        const ok = await confirm({
            title: "Confirmation",
            message: "Voulez-vous vraiment supprimer cette séance ?",
            confirmLabel: "Supprimer",
            destructive: true,
        });
        if (!ok) return;
        try {
            await deleteWorkout(workoutId);
            if (running) {
                clear();
                clearAllCheckedSets();
            }
            invalidateWorkoutsCache();
            toast("Séance supprimée");
            router.replace("/workouts");
        } catch (err) {
            alert(getErrorMessage(err, "Erreur lors de la suppression de la séance"), "Erreur");
        }
    };

    if (loading) return <Loader />;

    if (error || !workout) {
        return (
            <main className="page-shell">
                <PageHeader title="Séance" backHref="/workouts" />
                <ErrorState message={error ?? "Séance introuvable"} onRetry={() => refresh(false)} />
            </main>
        );
    }

    const count = workout.exercises.length;
    const done = workout.exercises.filter(isExerciseCompleted).length;

    return (
        <main className="page-shell workout-detail">
            <PageHeader
                title={workout.name}
                backHref="/workouts"
                actions={
                    <button type="button" className="circle-btn" aria-label="Options de la séance" onClick={() => setMenuOpen(true)}>
                        <Ellipsis size={20} />
                    </button>
                }
            />

            <SessionCard running={running} onStart={handleStart} onFinish={handleFinish} disabled={count === 0 && !running} />

            {lastSession && (
                <Section
                    title="Dernière séance"
                    aside={
                        <Link href={`/history?workout=${lastSession.workout_id}`} className="history-link">
                            Voir tout
                            <ChevronRight size={14} aria-hidden="true" />
                        </Link>
                    }
                >
                    <LastWorkoutSessionCard session={lastSession} />
                </Section>
            )}

            <Section title="Exercices" aside={running && count > 0 ? `${done}/${count}` : undefined}>
                {count === 0 ? (
                    <EmptyState message="Aucun exercice pour le moment" />
                ) : (
                    <ul className="list">
                        {workout.exercises.map((exercise, i) => (
                            <li key={exercise.id}>
                                <ExerciseItem exercise={exercise} index={i} />
                            </li>
                        ))}
                    </ul>
                )}
                <AddButton href={`/workouts/${workoutId}/exercises/new`} label="Ajouter un exercice" />
            </Section>

            <OptionsSheet
                open={menuOpen}
                onClose={() => setMenuOpen(false)}
                title="Options de la séance"
                options={[
                    { label: "Modifier la séance", icon: Pencil, onSelect: () => router.push(`/workouts/${workoutId}/edit`) },
                    { label: "Supprimer la séance", icon: Trash, onSelect: handleDelete, destructive: true },
                ]}
            />
        </main>
    );
}
