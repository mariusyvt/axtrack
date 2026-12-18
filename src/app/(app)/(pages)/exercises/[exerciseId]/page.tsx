"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Ellipsis, History, Pencil, Trash } from "lucide-react";
import { deleteExercise } from "@/api/services/exercise.service";
import { queueWrite } from "@/api/offline/sync";
import {
    applyOp,
    discardExerciseOps,
    generateId,
    newTempId,
    onSetIdRemapped,
    OutboxOp,
    replaceSetId,
} from "@/api/offline/queue";
import { getErrorMessage } from "@/api/config/api.config";
import { AddSetPayload, Exercise, ExerciseSet, SetKind } from "@/types/exercise.types";
import { useExercise } from "@/hooks/useExercise";
import { useCheckedSets } from "@/hooks/useCheckedSets";
import { useFeedback } from "@/hooks/useFeedback";
import { useWorkoutSession } from "@/hooks/useWorkoutSession";
import { useLastPerformance } from "@/hooks/useSessionHistory";
import { getActiveIndex, getSupersetNames, groupSetsByNumber } from "@/utils/workout.utils";
import {
    formatSetDuration,
    formatWeight,
    MAX_REPS,
    parseDurationInput,
    parseIntStrict,
    parseWeight,
    sanitizeDurationInput,
    sanitizeIntInput,
    sanitizeWeightInput,
} from "@/utils/format.utils";
import { writeCheckedSets } from "@/utils/storage.utils";
import { hapticTap } from "@/utils/haptics.utils";
import SetRow, { SetCell, SetField, SetStatus } from "@/components/exercises/SetRow";
import ExerciseCarousel from "@/components/exercises/ExerciseCarousel";
import RestTimer from "@/components/exercises/RestTimer";
import HeaderAvatar from "@/components/profile/HeaderAvatar";
import PageHeader from "@/components/ui/PageHeader";
import Section from "@/components/ui/Section";
import OptionsSheet from "@/components/ui/OptionsSheet";
import AddButton from "@/components/ui/AddButton";
import ErrorState from "@/components/ui/ErrorState";
import Loader from "@/components/Loader";

const DEBOUNCE_MS = 300;

const LIST_KEY: Record<SetKind, "sets" | "drop_sets" | "supersets"> = {
    sets: "sets",
    "drop-sets": "drop_sets",
    supersets: "supersets",
};

const cellKey = (cell: SetCell, field: SetField) => `${cell.kind}-${cell.row.id}-${field}`;

const formatField = (cell: SetCell, field: SetField): string => {
    if (field === "weight") return formatWeight(Number(cell.row.weight));
    if (field === "duration_seconds") return formatSetDuration(cell.row.duration_seconds);
    return String(cell.row.reps);
};

/** Texte nettoyé + valeur numérique (`null` tant que la saisie est incomplète). */
const parseField = (field: SetField, raw: string): { text: string; value: number | null } => {
    if (field === "weight") {
        const text = sanitizeWeightInput(raw);
        return { text, value: parseWeight(text) };
    }
    if (field === "duration_seconds") {
        const text = sanitizeDurationInput(raw);
        return { text, value: parseDurationInput(text) };
    }
    const text = sanitizeIntInput(raw, 4);
    const value = parseIntStrict(text);
    return value !== null && value > MAX_REPS ? { text: String(MAX_REPS), value: MAX_REPS } : { text, value };
};

/** Remplace la valeur `field` de la ligne `rowId` dans la liste `kind` de l'exercice. */
const patchRow = (exercise: Exercise, kind: SetKind, rowId: number, field: SetField, value: number): Exercise => {
    const listKey = LIST_KEY[kind];
    const list = exercise[listKey] as ExerciseSet[];
    return { ...exercise, [listKey]: list.map((r) => (r.id === rowId ? { ...r, [field]: value } : r)) };
};

interface PendingEdit {
    timer: number;
    run: () => Promise<void>;
}

export default function ExerciseDetailPage() {
    const router = useRouter();
    const exerciseId = Number(useParams<{ exerciseId: string }>().exerciseId);
    const { exercise, setExercise, loading, error, refresh } = useExercise(exerciseId);
    const { checked, toggle, reload: reloadChecked } = useCheckedSets(exerciseId);
    const { session, start, isRunning } = useWorkoutSession();
    const lastPerformance = useLastPerformance(exerciseId);
    const { alert, confirm, toast } = useFeedback();

    const [drafts, setDrafts] = useState<Record<string, string>>({});
    const [menuOpen, setMenuOpen] = useState(false);
    const [busy, setBusy] = useState(false);
    const pending = useRef(new Map<string, PendingEdit>());

    const groups = useMemo(() => (exercise ? groupSetsByNumber(exercise) : []), [exercise]);
    // Ignore les identifiants de séries supprimées entre-temps.
    const checkedIds = useMemo(() => {
        const ids = new Set(groups.map((g) => g.set.id));
        return new Set(checked.filter((id) => ids.has(id)));
    }, [checked, groups]);
    const activeIndex = getActiveIndex(groups, checkedIds);

    /** Exécute immédiatement les modifications en attente (avant ajout / suppression / départ). */
    const flushPending = useCallback(async () => {
        const edits = [...pending.current.values()];
        pending.current.clear();
        edits.forEach((e) => window.clearTimeout(e.timer));
        await Promise.allSettled(edits.map((e) => e.run()));
    }, []);

    useEffect(() => () => void flushPending(), [flushPending]);

    // Série ajoutée hors ligne enfin créée par l'API : elle prend son identifiant définitif à l'écran.
    useEffect(
        () =>
            onSetIdRemapped((id, from, to) => {
                if (id !== exerciseId) return;
                setExercise((e) => (e ? replaceSetId(e, from, to) : e));
                reloadChecked();
            }),
        [exerciseId, setExercise, reloadChecked]
    );

    /** Ajout / suppression de séries : appliqué tout de suite à l'écran, envoyé en arrière-plan (même hors ligne). */
    const writeSets = (current: Exercise, ops: Parameters<typeof queueWrite>[0][]): Exercise => {
        const queued = ops.map((op) => queueWrite(op));
        if (queued.some((op) => !op)) {
            void refresh(true);
            return current;
        }
        const endpoint = `/exercises/${current.id}`;
        const next = (queued as OutboxOp[]).reduce(
            (acc, op) => (applyOp(endpoint, { data: acc }, op) as { data: Exercise }).data,
            current
        );
        setExercise(next);
        return next;
    };

    /** `completed` = toutes les séries cochées ; envoyé à l'API en arrière-plan (même hors ligne). */
    const syncCompleted = useCallback(
        async (current: Exercise, ids: Set<number>) => {
            const allChecked = current.sets.length > 0 && current.sets.every((s) => ids.has(s.id));
            if (allChecked === current.completed) return;
            setExercise((e) => (e ? { ...e, completed: allChecked } : e));
            queueWrite({ type: "patch-exercise", exerciseId: current.id, payload: { completed: allChecked } });
        },
        [setExercise]
    );

    /** Première action sur une série sans séance en cours : le chrono démarre (une autre séance n'est jamais remplacée). */
    const autoStartSession = () => {
        if (!exercise || session) return;
        start(exercise.workout_id);
        toast("Séance lancée");
    };

    const getValue = (cell: SetCell, field: SetField) => drafts[cellKey(cell, field)] ?? formatField(cell, field);

    const handleChange = (cell: SetCell, field: SetField, raw: string) => {
        if (!exercise) return;
        const key = cellKey(cell, field);
        const { text, value } = parseField(field, raw);
        setDrafts((d) => ({ ...d, [key]: text }));
        if (value === null) return;
        const newValue = value;
        autoStartSession();

        setExercise((e) => (e ? patchRow(e, cell.kind, cell.row.id, field, newValue) : e));

        const existing = pending.current.get(key);
        if (existing) window.clearTimeout(existing.timer);

        // Enregistrée localement puis envoyée en arrière-plan (réessayée tant que le réseau manque).
        const run = async () => {
            pending.current.delete(key);
            queueWrite({
                type: "patch-set",
                exerciseId: exercise.id,
                kind: cell.kind,
                setId: cell.row.id,
                payload: { [field]: newValue },
            });
        };
        pending.current.set(key, { timer: window.setTimeout(run, DEBOUNCE_MS), run });
    };

    const handleBlur = (cell: SetCell, field: SetField) => {
        const key = cellKey(cell, field);
        setDrafts((d) => {
            if (!(key in d)) return d;
            const next = { ...d };
            delete next[key];
            return next;
        });
    };

    const handleToggle = (setId: number) => {
        if (!exercise) return;
        hapticTap();
        const next = new Set(checkedIds);
        if (next.has(setId)) next.delete(setId);
        else {
            next.add(setId);
            autoStartSession();
        }
        toggle(setId);
        void syncCompleted(exercise, next);
    };

    const handleAddSet = async () => {
        if (!exercise || busy) return;
        hapticTap();
        setBusy(true);
        await flushPending();
        const add = (kind: SetKind, payload: AddSetPayload = {}) => ({
            type: "add-set" as const,
            exerciseId: exercise.id,
            kind,
            tempId: newTempId(),
            payload: { ...payload, client_id: generateId() },
        });
        const ops = [add("sets")];
        if (exercise.drop_set_enabled) ops.push(add("drop-sets"));
        for (const name of getSupersetNames(exercise)) ops.push(add("supersets", { name }));
        const next = writeSets(exercise, ops);
        await syncCompleted(next, checkedIds);
        setBusy(false);
    };

    const handleDeleteGroup = async (index: number) => {
        if (!exercise || busy) return;
        if (groups.length <= 1) {
            await alert("Vous devez garder au moins une série dans l'exercice", "Action impossible");
            return;
        }
        const group = groups[index];
        setBusy(true);
        await flushPending();
        const remove = (kind: SetKind, setId: number) => ({
            type: "delete-set" as const,
            exerciseId: exercise.id,
            kind,
            setId,
        });
        const ops = group.supersets.map((s) => remove("supersets", s.id));
        if (group.dropSet) ops.push(remove("drop-sets", group.dropSet.id));
        ops.push(remove("sets", group.set.id));
        if (checked.includes(group.set.id)) toggle(group.set.id);
        const next = writeSets(exercise, ops);
        await syncCompleted(next, new Set([...checkedIds].filter((id) => id !== group.set.id)));
        setBusy(false);
    };

    const handleDelete = async () => {
        if (!exercise) return;
        const ok = await confirm({
            title: "Confirmation",
            message: "Voulez-vous vraiment supprimer cet exercice ?",
            confirmLabel: "Supprimer",
            destructive: true,
        });
        if (!ok) return;
        try {
            pending.current.forEach((e) => window.clearTimeout(e.timer));
            pending.current.clear();
            await deleteExercise(exercise.id);
            discardExerciseOps(exercise.id);
            writeCheckedSets(exercise.id, []);
            toast("Exercice supprimé");
            router.replace(`/workouts/${exercise.workout_id}`);
        } catch (err) {
            alert(getErrorMessage(err, "Impossible de supprimer l'exercice"), "Erreur");
        }
    };

    if (loading) return <Loader />;

    if (error || !exercise) {
        return (
            <main className="page-shell">
                <PageHeader title="Exercice" backHref="/workouts" />
                <ErrorState message={error ?? "Exercice introuvable"} onRetry={() => refresh(false)} />
            </main>
        );
    }

    const statusOf = (index: number): SetStatus =>
        activeIndex === -1 || index < activeIndex ? "done" : index === activeIndex ? "active" : "upcoming";

    const doneCount = groups.filter((g) => checkedIds.has(g.set.id)).length;

    return (
        <main className="exercise-detail">
            <ExerciseCarousel
                name={exercise.name}
                updatedAt={exercise.updated_at}
                settings={exercise.settings}
                showTimer={isRunning(exercise.workout_id)}
                toolbar={
                    <>
                        <Link href={`/workouts/${exercise.workout_id}`} className="exercise-carousel__btn" aria-label="Retour à la séance">
                            <ArrowLeft size={20} />
                        </Link>
                        <div className="exercise-carousel__actions">
                            {lastPerformance && (
                                <Link
                                    href={`/history?tab=exercises&exercise=${exercise.library_exercise_id}`}
                                    className="exercise-carousel__btn"
                                    aria-label="Historique de l'exercice"
                                >
                                    <History size={20} />
                                </Link>
                            )}
                            <button type="button" className="exercise-carousel__btn" aria-label="Options de l'exercice" onClick={() => setMenuOpen(true)}>
                                <Ellipsis size={20} />
                            </button>
                            <HeaderAvatar onAccent />
                        </div>
                    </>
                }
            />

            <div className="page-shell exercise-detail__body">
                {exercise.rest_seconds ? <RestTimer exerciseId={exercise.id} durationSeconds={exercise.rest_seconds} /> : null}

                <Section
                    title="Séries"
                    aside={`${doneCount}/${groups.length}`}
                >
                    <div className="set-table" aria-busy={busy}>
                        <div className="set-table__head" aria-hidden="true">
                            <span>Série</span>
                            <span>Poids</span>
                            <span>{exercise.type === "duration" ? "Durée" : "Reps"}</span>
                            <span>Fait</span>
                        </div>
                        <ul className="set-table__body">
                            {groups.map((group, index) => (
                                <SetRow
                                    key={group.set.id}
                                    group={group}
                                    status={statusOf(index)}
                                    checked={checkedIds.has(group.set.id)}
                                    getValue={getValue}
                                    onChange={handleChange}
                                    onBlur={handleBlur}
                                    onToggle={() => handleToggle(group.set.id)}
                                    onDelete={() => handleDeleteGroup(index)}
                                    valueField={exercise.type === "duration" ? "duration_seconds" : "reps"}
                                />
                            ))}
                        </ul>
                    </div>
                    <AddButton label="Ajouter une série" onClick={handleAddSet} disabled={busy} />
                </Section>
            </div>

            <OptionsSheet
                open={menuOpen}
                onClose={() => setMenuOpen(false)}
                title="Options de l'exercice"
                options={[
                    { label: "Modifier l'exercice", icon: Pencil, onSelect: () => router.push(`/exercises/${exercise.id}/edit`) },
                    { label: "Supprimer l'exercice", icon: Trash, onSelect: handleDelete, destructive: true },
                ]}
            />
        </main>
    );
}
