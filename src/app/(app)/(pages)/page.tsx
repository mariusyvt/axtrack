"use client";

import { Suspense, useEffect, useMemo, useRef } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ChevronRight, Timer } from "lucide-react";
import { useWorkouts } from "@/hooks/useWorkouts";
import { useWeekStats } from "@/hooks/useWeekStats";
import { useElapsed, useWorkoutSession } from "@/hooks/useWorkoutSession";
import { useFeedback } from "@/hooks/useFeedback";
import { DayOfWeek } from "@/types/workout.types";
import { dateToDay } from "@/utils/days.utils";
import { formatDuration } from "@/utils/format.utils";
import { formatInteger, formatTotalDuration } from "@/utils/stats.utils";
import PageHeader from "@/components/ui/PageHeader";
import Section from "@/components/ui/Section";
import IconBox from "@/components/ui/IconBox";
import WeekDays from "@/components/home/WeekDays";
import WorkoutCard from "@/components/workouts/WorkoutCard";
import Loader from "@/components/Loader";
import HistorySessionCard from "@/components/history/HistorySessionCard";
import { useRecentSessions } from "@/hooks/useHistory";

// Autant que l'écran peut en afficher : la liste masque celles qui ne tiennent pas.
const RECENT_SESSIONS = 5;

function StatItem({ label, value, unit }: { label: string; value: string; unit?: string }) {
    return (
        <div className="stat-strip__item">
            <dt className="stat-strip__label">{label}</dt>
            <dd className="stat-strip__value">
                {value}
                {unit && <span className="stat-strip__unit">{unit}</span>}
            </dd>
        </div>
    );
}

function RunningSession({ workoutId, name }: { workoutId: number; name: string }) {
    const elapsed = useElapsed();
    return (
        <Link href={`/workouts/${workoutId}`} className="running-session">
            <IconBox tone="active">
                <Timer />
            </IconBox>
            <span className="running-session__text">
                <span className="running-session__name">{name}</span>
            </span>
            <span className="running-session__time" role="timer">
                {formatDuration(elapsed)}
            </span>
            <ChevronRight size={20} aria-hidden="true" />
        </Link>
    );
}

/** Retour du lien de vérification d'email (`/?verified=true`) : confirmation puis nettoyage de l'URL. */
function VerifiedEmailToast() {
    const verified = useSearchParams().get("verified") === "true";
    const router = useRouter();
    const { toast } = useFeedback();
    const shown = useRef(false);

    useEffect(() => {
        if (!verified || shown.current) return;
        shown.current = true;
        toast("Ton email a été vérifié, bienvenue sur AxTrack !");
        router.replace("/");
    }, [verified, router, toast]);

    return null;
}

export default function HomePage() {
    const { workouts, loading } = useWorkouts();
    const { session } = useWorkoutSession();
    const { stats } = useWeekStats();
    const { sessions: recent, loading: recentLoading } = useRecentSessions(RECENT_SESSIONS);

    const plannedDays = useMemo(
        () => new Set(workouts.map((w) => w.day_of_week).filter((d): d is DayOfWeek => d !== null)),
        [workouts]
    );
    // Rendu uniquement côté client (pages protégées) : pas de risque d'écart d'hydratation.
    const today = dateToDay(new Date());
    const todayWorkouts = workouts.filter((w) => w.day_of_week === today);
    const running = session && !session.endedAt ? workouts.find((w) => w.id === session.workoutId) : undefined;

    return (
        <main className="page-shell home-page">
            <PageHeader root title="Accueil" />
            <Suspense fallback={null}>
                <VerifiedEmailToast />
            </Suspense>

            <div className="card">
                <WeekDays plannedDays={plannedDays} />
            </div>

            {running && <RunningSession workoutId={running.id} name={running.name} />}

            <Section title="Aujourd'hui">
                {loading ? (
                    <Loader inline />
                ) : todayWorkouts.length > 0 ? (
                    <ul className="list">
                        {todayWorkouts.map((w) => (
                            <li key={w.id}>
                                <WorkoutCard workout={w} />
                            </li>
                        ))}
                    </ul>
                ) : (
                    <div className="card card--padded home-page__rest">
                        <p className="hint">Aucune séance prévue aujourd&apos;hui</p>
                    </div>
                )}
            </Section>

            {stats && (
                <Section title="Cette semaine">
                    <dl className="card stat-strip">
                        <StatItem label="Séances" value={String(stats.count)} />
                        <StatItem label="Durée" value={formatTotalDuration(stats.durationSeconds)} />
                        <StatItem label="Charge" value={formatInteger(stats.totalWeight)} unit="kg" />
                        <StatItem label="Volume" value={formatInteger(stats.volume)} unit="reps" />
                    </dl>
                </Section>
            )}

            {!recentLoading && recent.length > 0 && (
                <Section
                    className="home-page__recent"
                    title="Dernières séances"
                    aside={
                        <Link href="/history" className="history-link">
                            Voir tout
                            <ChevronRight size={14} aria-hidden="true" />
                        </Link>
                    }
                >
                    {/* Colonne qui passe à la ligne : les séances qui ne tiennent pas sont masquées, sans carte coupée. */}
                    <ul className="home-page__recent-list">
                        {recent.map((s) => (
                            <li key={s.id}>
                                <HistorySessionCard session={s} compact />
                            </li>
                        ))}
                    </ul>
                </Section>
            )}
        </main>
    );
}
