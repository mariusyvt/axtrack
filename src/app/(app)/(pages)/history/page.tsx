"use client";

import { Suspense, useCallback } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import PageHeader from "@/components/ui/PageHeader";
import Segmented from "@/components/ui/Segmented";
import Loader from "@/components/Loader";
import SessionsTab from "@/components/history/SessionsTab";
import ExercisesTab from "@/components/history/ExercisesTab";

type Tab = "sessions" | "exercises";

const TABS = [
    { value: "sessions", label: "Séances" },
    { value: "exercises", label: "Exercices" },
] as const;

const toId = (raw: string | null): number | null => {
    const n = Number(raw);
    return Number.isInteger(n) && n > 0 ? n : null;
};

/** Onglet et filtres dans l'URL : liens directs (« Voir tout ») et retour arrière conservés. */
function HistoryContent() {
    const router = useRouter();
    const pathname = usePathname();
    const params = useSearchParams();
    const tab: Tab = params.get("tab") === "exercises" ? "exercises" : "sessions";
    const workoutId = toId(params.get("workout"));
    const exerciseId = toId(params.get("exercise"));

    const update = useCallback(
        (changes: Record<string, string | null>) => {
            const next = new URLSearchParams(params.toString());
            for (const [key, value] of Object.entries(changes)) {
                if (value === null) next.delete(key);
                else next.set(key, value);
            }
            const qs = next.toString();
            router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
        },
        [params, pathname, router]
    );

    const changeExercise = useCallback((id: number) => update({ exercise: String(id) }), [update]);

    return (
        <>
            <Segmented
                label="Vue"
                options={TABS}
                value={tab}
                onChange={(value) => update({ tab: value === "sessions" ? null : value })}
                compact
            />
            {tab === "sessions" ? (
                <SessionsTab workoutId={workoutId} onWorkoutChange={(id) => update({ workout: id ? String(id) : null })} />
            ) : (
                <ExercisesTab exerciseId={exerciseId} onExerciseChange={changeExercise} />
            )}
        </>
    );
}

export default function HistoryPage() {
    return (
        <main className="page-shell history-page">
            <PageHeader title="Historique" backHref="/" historyBack />
            <Suspense fallback={<Loader inline />}>
                <HistoryContent />
            </Suspense>
        </main>
    );
}
