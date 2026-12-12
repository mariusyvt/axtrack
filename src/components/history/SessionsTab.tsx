"use client";

import { useMemo } from "react";
import Chip from "@/components/ui/Chip";
import EmptyState from "@/components/ui/EmptyState";
import ErrorState from "@/components/ui/ErrorState";
import Section from "@/components/ui/Section";
import StatCard from "@/components/ui/StatCard";
import Loader from "@/components/Loader";
import HistorySessionCard from "@/components/history/HistorySessionCard";
import { useMonthStats, useSessionsHistory } from "@/hooks/useHistory";
import { useWorkouts } from "@/hooks/useWorkouts";
import { groupByMonth } from "@/utils/history.utils";
import { formatInteger, formatTotalDuration } from "@/utils/stats.utils";

interface SessionsTabProps {
    workoutId: number | null;
    onWorkoutChange: (workoutId: number | null) => void;
}

export default function SessionsTab({ workoutId, onWorkoutChange }: SessionsTabProps) {
    const { workouts } = useWorkouts();
    const stats = useMonthStats(workoutId);
    const { items, total, loading, loadingMore, error, hasMore, loadMore, reload } = useSessionsHistory(workoutId);
    const months = useMemo(() => groupByMonth(items), [items]);

    return (
        <>
            {workouts.length > 1 && (
                <div className="chip-group chip-group--scroll" role="group" aria-label="Filtrer par séance">
                    <Chip label="Toutes" selected={workoutId === null} onClick={() => onWorkoutChange(null)} />
                    {workouts.map((w) => (
                        <Chip key={w.id} label={w.name} selected={workoutId === w.id} onClick={() => onWorkoutChange(w.id)} />
                    ))}
                </div>
            )}

            {stats && (
                <Section title="Ce mois-ci">
                    <div className="stat-grid">
                        <StatCard label="Séances" value={String(stats.count)} />
                        <StatCard label="Durée" value={formatTotalDuration(stats.durationSeconds)} />
                        <StatCard label="Charge" value={formatInteger(stats.totalWeight)} unit="kg" />
                        <StatCard label="Volume" value={formatInteger(stats.volume)} unit="reps" />
                    </div>
                </Section>
            )}

            {loading ? (
                <Loader inline />
            ) : error && items.length === 0 ? (
                <ErrorState message={error} onRetry={reload} />
            ) : items.length === 0 ? (
                <EmptyState message="Valide une séance pour la retrouver ici" title="Aucune séance" />
            ) : (
                <>
                    {months.map((month) => (
                        <Section key={month.key} title={month.label} aside={`${month.items.length}`}>
                            <ul className="list">
                                {month.items.map((s) => (
                                    <li key={s.id}>
                                        <HistorySessionCard session={s} />
                                    </li>
                                ))}
                            </ul>
                        </Section>
                    ))}
                    {hasMore && (
                        <button type="button" className="btn btn--secondary" onClick={loadMore} disabled={loadingMore}>
                            {loadingMore ? "Chargement…" : `Voir plus (${total - items.length})`}
                        </button>
                    )}
                </>
            )}
        </>
    );
}
