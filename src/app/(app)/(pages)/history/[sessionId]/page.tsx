"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { TrendingUp, Trash2 } from "lucide-react";
import { deleteSession } from "@/api/services/session.service";
import { getErrorMessage } from "@/api/config/api.config";
import { useFeedback } from "@/hooks/useFeedback";
import { useSessionDetail } from "@/hooks/useHistory";
import PageHeader from "@/components/ui/PageHeader";
import { canGoBack } from "@/utils/navigation.utils";
import Section from "@/components/ui/Section";
import StatCard from "@/components/ui/StatCard";
import ErrorState from "@/components/ui/ErrorState";
import Loader from "@/components/Loader";
import SessionSetList from "@/components/history/SessionSetList";
import { scoreToDifficulty } from "@/utils/difficulty.utils";
import { formatDateTime, formatDuration } from "@/utils/format.utils";
import { groupSetsByExercise } from "@/utils/history.utils";
import { formatInteger } from "@/utils/stats.utils";

export default function HistorySessionPage() {
    const { sessionId } = useParams<{ sessionId: string }>();
    const router = useRouter();
    const { confirm, toast, alert } = useFeedback();
    const { session, loading, error, reload } = useSessionDetail(Number(sessionId));
    const exercises = useMemo(() => groupSetsByExercise(session?.sets ?? []), [session]);
    const [deleting, setDeleting] = useState(false);

    const handleDelete = async () => {
        if (!session) return;
        const ok = await confirm({
            title: "Supprimer la séance",
            message: "Elle disparaîtra de l'historique et des statistiques.",
            confirmLabel: "Supprimer",
            destructive: true,
        });
        if (!ok) return;
        setDeleting(true);
        try {
            await deleteSession(session.id);
            toast("Séance supprimée");
            if (canGoBack()) router.back();
            else router.replace("/history");
        } catch (err) {
            setDeleting(false);
            await alert(getErrorMessage(err, "Impossible de supprimer la séance."), "Erreur");
        }
    };

    if (loading) return <Loader />;

    if (error || !session) {
        return (
            <main className="page-shell">
                <PageHeader title="Séance" backHref="/history" historyBack />
                <ErrorState message={error ?? "Séance introuvable."} onRetry={reload} />
            </main>
        );
    }

    const difficulty = scoreToDifficulty(session.difficulty);

    return (
        <main className="page-shell history-page">
            <PageHeader
                title={session.workout.name}
                eyebrow={formatDateTime(session.performed_at)}
                backHref="/history" historyBack
                actions={
                    <button type="button" className="circle-btn" onClick={handleDelete} disabled={deleting} aria-label="Supprimer la séance">
                        <Trash2 size={18} />
                    </button>
                }
            />

            <div className="stat-grid">
                <StatCard label="Durée" value={formatDuration(Number(session.duration_seconds))} />
                <StatCard label="Difficulté" value={difficulty ?? "–"} />
                <StatCard label="Charge" value={formatInteger(Number(session.total_weight))} unit="kg" />
                <StatCard label="Volume" value={formatInteger(Number(session.volume))} unit="reps" />
            </div>

            {session.notes && (
                <Section title="Commentaire">
                    <p className="card card--padded history-notes">{session.notes}</p>
                </Section>
            )}

            {exercises.length === 0 ? (
                <p className="hint">Le détail des séries n&apos;a pas été enregistré pour cette séance.</p>
            ) : (
                exercises.map((ex) => (
                    <Section
                        key={ex.key}
                        title={ex.name}
                        aside={
                            ex.libraryExerciseId !== null && (
                                <Link href={`/history?tab=exercises&exercise=${ex.libraryExerciseId}`} className="history-link">
                                    <TrendingUp size={14} aria-hidden="true" />
                                    Progression
                                </Link>
                            )
                        }
                    >
                        <div className="card card--padded">
                            <SessionSetList sets={ex.sets} />
                        </div>
                    </Section>
                ))
            )}
        </main>
    );
}
