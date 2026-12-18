"use client";

import { useEffect, useMemo } from "react";
import Link from "next/link";
import EmptyState from "@/components/ui/EmptyState";
import ErrorState from "@/components/ui/ErrorState";
import Section from "@/components/ui/Section";
import StatCard from "@/components/ui/StatCard";
import Loader from "@/components/Loader";
import ExercisePicker from "@/components/history/ExercisePicker";
import ProgressChart from "@/components/history/ProgressChart";
import SessionSetList from "@/components/history/SessionSetList";
import { useExerciseHistory, usePerformedExercises } from "@/hooks/useHistory";
import { formatDate } from "@/utils/format.utils";
import { buildProgression, formatMetric, sessionHref } from "@/utils/history.utils";

interface ExercisesTabProps {
    /** Exercice de la bibliothèque (historique de toutes les séances qui l'utilisent). */
    exerciseId: number | null;
    onExerciseChange: (libraryExerciseId: number) => void;
}

const METRIC_LABEL = { weight: "Poids max", reps: "Reps max", duration: "Durée max" } as const;

export default function ExercisesTab({ exerciseId, onExerciseChange }: ExercisesTabProps) {
    const performed = usePerformedExercises();
    const known = performed.exercises.some((e) => e.library_exercise_id === exerciseId);
    // Sans choix (ou exercice sans historique), on montre le dernier réalisé.
    const selectedId = known ? exerciseId : (performed.exercises[0]?.library_exercise_id ?? null);
    const selected = performed.exercises.find((e) => e.library_exercise_id === selectedId);
    const history = useExerciseHistory(selectedId);
    const progression = useMemo(
        () => buildProgression(history.items, selected?.exercise_type ?? "reps"),
        [history.items, selected?.exercise_type]
    );

    useEffect(() => {
        if (!performed.loading && selectedId !== null && selectedId !== exerciseId) onExerciseChange(selectedId);
    }, [performed.loading, selectedId, exerciseId, onExerciseChange]);

    if (performed.loading) return <Loader inline />;
    if (performed.error) return <ErrorState message={performed.error} onRetry={performed.reload} />;
    if (performed.exercises.length === 0) {
        return <EmptyState title="Aucun exercice" message="Coche tes séries et valide une séance pour suivre ta progression" />;
    }

    const last = progression.points.at(-1);

    return (
        <>
            <ExercisePicker exercises={performed.exercises} value={selectedId} onChange={onExerciseChange} />

            {history.loading ? (
                <Loader inline />
            ) : history.error && history.items.length === 0 ? (
                <ErrorState message={history.error} onRetry={history.reload} />
            ) : (
                <>
                    <div className="stat-grid">
                        <StatCard
                            label={`Record · ${METRIC_LABEL[progression.metric].toLowerCase()}`}
                            value={progression.record ? formatMetric(progression.record.value, progression.metric) : "–"}
                        />
                        <StatCard label="Dernière fois" value={last ? formatMetric(last.value, progression.metric) : "–"} />
                    </div>

                    {progression.points.length > 1 && (
                        <Section title="Progression" aside={METRIC_LABEL[progression.metric]}>
                            <div className="card card--padded">
                                <ProgressChart progression={progression} />
                            </div>
                        </Section>
                    )}

                    <Section title="Séances" aside={String(history.total)}>
                        <ul className="list">
                            {history.items.map((entry) => (
                                <li key={entry.id} className="card card--padded history-entry">
                                    <Link href={sessionHref(entry.id)} className="history-entry__head">
                                        <span className="history-entry__date">{formatDate(new Date(entry.performed_at))}</span>
                                        <span className="history-entry__workout">{entry.workout.name}</span>
                                    </Link>
                                    <SessionSetList sets={entry.sets} />
                                    {entry.notes && <p className="history-entry__notes">« {entry.notes} »</p>}
                                </li>
                            ))}
                        </ul>
                    </Section>

                    {history.hasMore && (
                        <button type="button" className="btn btn--secondary" onClick={history.loadMore} disabled={history.loadingMore}>
                            {history.loadingMore ? "Chargement…" : `Voir plus (${history.total - history.items.length})`}
                        </button>
                    )}
                </>
            )}
        </>
    );
}
