"use client";

import { ArrowDownAZ, ArrowUpDown, CalendarDays, Clock, FilePlus, History, Plus, Tag } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useWorkouts } from "@/hooks/useWorkouts";
import { useSplits } from "@/hooks/useSplits";
import SplitSwitcher from "@/components/splits/SplitSwitcher";
import WorkoutCard from "@/components/workouts/WorkoutCard";
import PageHeader from "@/components/ui/PageHeader";
import EmptyState from "@/components/ui/EmptyState";
import ErrorState from "@/components/ui/ErrorState";
import OptionsSheet from "@/components/ui/OptionsSheet";
import Loader from "@/components/Loader";
import { readJson, writeJson } from "@/utils/storage.utils";
import { STORAGE_KEYS } from "@/utils/constants";
import { DEFAULT_WORKOUT_SORT, isWorkoutSort, sortWorkouts, WORKOUT_SORTS, WorkoutSort } from "@/utils/workout-sort.utils";

const SORT_ICONS = { day: CalendarDays, updated: Clock, created: FilePlus, name: ArrowDownAZ, category: Tag };

export default function WorkoutsPage() {
    const { workouts, loading, error, refresh } = useWorkouts();
    const { splits, active, refresh: refreshSplits } = useSplits();
    const count = workouts.length;
    const [sort, setSort] = useState<WorkoutSort>(DEFAULT_WORKOUT_SORT);
    const [sortOpen, setSortOpen] = useState(false);
    const sorted = useMemo(() => sortWorkouts(workouts, sort), [workouts, sort]);

    // Lu après le montage : localStorage n'existe pas au rendu serveur.
    useEffect(() => {
        const saved = readJson<string>(STORAGE_KEYS.workoutsSort);
        if (isWorkoutSort(saved)) setSort(saved);
    }, []);

    const changeSort = (value: WorkoutSort) => {
        setSort(value);
        writeJson(STORAGE_KEYS.workoutsSort, value);
    };

    const onSplitsChange = async (workoutsChanged: boolean) => {
        // `refresh` force le rechargement et vide le cache partagé avec l'accueil.
        await Promise.all([refreshSplits(), workoutsChanged && refresh()]);
    };

    return (
        <main className="page-shell">
            <PageHeader
                root
                title="Séances"
                eyebrow={<SplitSwitcher splits={splits} active={active} onChange={onSplitsChange} />}
                titleAction={
                    <div className="page-header__title-actions">
                        <Link href="/history" className="circle-btn" aria-label="Historique des séances">
                            <History size={20} />
                        </Link>
                        {count > 1 && (
                            <button type="button" className="circle-btn" onClick={() => setSortOpen(true)} aria-label="Trier les séances">
                                <ArrowUpDown size={20} />
                            </button>
                        )}
                    </div>
                }
            />

            {loading ? (
                <Loader inline />
            ) : error ? (
                <ErrorState message={error} onRetry={refresh} />
            ) : count === 0 ? (
                <EmptyState
                    message={active ? `Aucune séance dans « ${active.name} »` : "Aucune séance enregistrée pour le moment"}
                    action={
                        <Link href="/workouts/new" className="btn btn--primary btn--auto">
                            <Plus size={18} aria-hidden="true" />
                            Créer une séance
                        </Link>
                    }
                />
            ) : (
                <ul className="list">
                    {sorted.map((w) => (
                        <li key={w.id}>
                            <WorkoutCard workout={w} />
                        </li>
                    ))}
                </ul>
            )}

            <OptionsSheet
                open={sortOpen}
                onClose={() => setSortOpen(false)}
                title="Trier par"
                options={WORKOUT_SORTS.map(({ value, label }) => ({
                    label,
                    icon: SORT_ICONS[value],
                    selected: sort === value,
                    onSelect: () => changeSort(value),
                }))}
            />
        </main>
    );
}
