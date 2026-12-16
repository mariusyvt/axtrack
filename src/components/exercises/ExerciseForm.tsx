"use client";

import { FormEvent, ReactNode, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowDownWideNarrow, ArrowLeft, Armchair, Cable, MoveVertical, Pencil, RectangleHorizontal, Shield, X, Zap } from "lucide-react";
import { createExercise, getExercise } from "@/api/services/exercise.service";
import { ExerciseEditPlanError, runExerciseEditPlan } from "@/api/services/exercise-edit.service";
import { Exercise, ExerciseType, LibraryExercise } from "@/types/exercise.types";
import { buildExerciseEditPlan, exerciseToForm } from "@/utils/exercise-edit.utils";
import { getErrorMessage } from "@/api/config/api.config";
import { useFeedback } from "@/hooks/useFeedback";
import { useLibraryExercise, useLibraryExercises } from "@/hooks/useLibrary";
import {
    defaultUsage,
    filterLibrarySuggestions,
    formatUsage,
    formatUsageList,
    prefillFromUsage,
    selectLibraryExercise,
    unlinkLibraryExercise,
} from "@/utils/library.utils";
import {
    buildExercisePayload,
    createEmptyExerciseForm,
    ExerciseFormState,
    MACHINE_SETTINGS,
    MAX_SUPERSETS,
    maxSetCount,
    SupersetDraft,
    validateSupersets,
} from "@/utils/exercise-form.utils";
import {
    canContinueExerciseStep,
    EXERCISE_STEP_META,
    ExerciseStep,
    getExerciseSteps,
    skipExerciseStep,
    validateExerciseStep,
} from "@/utils/exercise-steps.utils";
import { sanitizeDurationInput, sanitizeIntInput, sanitizeWeightInput } from "@/utils/format.utils";
import PageHeader from "@/components/ui/PageHeader";
import Section from "@/components/ui/Section";
import MetricInput from "@/components/ui/MetricInput";
import OptionCard from "@/components/ui/OptionCard";
import Stepper from "@/components/ui/Stepper";
import Segmented, { SegmentedOption } from "@/components/ui/Segmented";
import AddButton from "@/components/ui/AddButton";
import IconBox from "@/components/ui/IconBox";
import Chip from "@/components/ui/Chip";
import StickyFooter from "@/components/ui/StickyFooter";
import HandIcon from "@/components/icons/HandIcon";
import SupersetSheet from "@/components/exercises/SupersetSheet";

const MACHINE_SETTING_UI: Record<(typeof MACHINE_SETTINGS)[number], { title: string; icon: typeof Cable }> = {
    "Réglage Poulie": { title: "Poulie", icon: Cable },
    "Réglage Banc": { title: "Banc", icon: RectangleHorizontal },
    "Réglage Dossier": { title: "Dossier", icon: Armchair },
    "Réglage Thoracique": { title: "Thoracique", icon: Shield },
    "Réglage Assise": { title: "Assise", icon: MoveVertical },
};

const TYPE_OPTIONS: SegmentedOption<ExerciseType>[] = [
    { value: "reps", label: "Répétitions" },
    { value: "duration", label: "Durée", hint: "planche, cardio" },
];

interface ExerciseFormProps {
    workoutId: number;
    /** Exercice existant : passe le formulaire en mode modification. */
    exercise?: Exercise;
}

export default function ExerciseForm({ workoutId, exercise: initialExercise }: ExerciseFormProps) {
    const router = useRouter();
    const { alert, toast } = useFeedback();
    /** Référence du calcul des modifications : rechargée depuis l'API après un échec partiel. */
    const [exercise, setExercise] = useState(initialExercise);
    const [form, setForm] = useState<ExerciseFormState>(() => (exercise ? exerciseToForm(exercise) : createEmptyExerciseForm()));
    /** `null` = fermé, `-1` = ajout, sinon index du superset édité. */
    const [supersetIndex, setSupersetIndex] = useState<number | null>(null);
    const [submitting, setSubmitting] = useState(false);
    // Verrou synchrone : `submitting` n'est à jour qu'au rendu suivant (double appui rapide).
    const submittingRef = useRef(false);
    const [step, setStep] = useState<ExerciseStep>("identity");

    const isEdit = exercise !== undefined;
    const library = useLibraryExercises(!isEdit);
    /** Édition : autres séances qui partagent le nom et les réglages. */
    const libraryDetail = useLibraryExercise(exercise?.library_exercise_id);
    const sharedWith = libraryDetail ? formatUsageList(libraryDetail.usages, exercise?.id) : "";
    const [selectedLibrary, setSelectedLibrary] = useState<LibraryExercise | null>(null);
    const [sourceUsageId, setSourceUsageId] = useState<number | null>(null);
    const [prefilling, setPrefilling] = useState(false);
    // Dernière utilisation demandée : ignore les réponses arrivées dans le désordre.
    const prefillRequest = useRef(0);
    const suggestions = selectedLibrary ? [] : filterLibrarySuggestions(library, form.name);
    const isDuration = form.type === "duration";
    const backHref = isEdit ? `/exercises/${exercise.id}` : `/workouts/${workoutId}`;
    const set = (patch: Partial<ExerciseFormState>) => setForm((f) => ({ ...f, ...patch }));
    const setMachine = (name: string, patch: Partial<{ enabled: boolean; value: number }>) =>
        setForm((f) => ({ ...f, settings: { ...f.settings, [name]: { ...f.settings[name], ...patch } } }));

    const canSubmit = form.name.trim().length > 0 && !submitting;

    const steps = getExerciseSteps(form.type, form.libraryExerciseId !== null);
    const stepIndex = Math.min(steps.indexOf(step), steps.length - 1);
    const isLastStep = stepIndex === steps.length - 1;
    const canContinue = canContinueExerciseStep(step, form) && !submitting && !prefilling;

    const goTo = (index: number) => {
        setStep(steps[index]);
        window.scrollTo({ top: 0 });
    };
    const goPrevious = () => goTo(stepIndex - 1);
    const skipStep = () => {
        set(skipExerciseStep(step));
        goTo(stepIndex + 1);
    };

    const handleSubmit = async (e: FormEvent) => {
        e.preventDefault();
        if (isEdit) {
            if (canSubmit) await submitEdit(exercise);
            return;
        }
        if (!canContinue) return;
        const error = validateExerciseStep(step, form);
        if (error) return alert(error, "Erreur");
        if (!isLastStep) return goTo(stepIndex + 1);
        await submitCreate();
    };

    const submitCreate = async () => {
        const result = buildExercisePayload(form);
        if (result.error !== undefined) return alert(result.error, "Erreur");

        if (submittingRef.current) return;
        submittingRef.current = true;
        setSubmitting(true);
        try {
            await createExercise(workoutId, result.payload);
            toast("Exercice créé");
            router.replace(backHref);
        } catch (err) {
            submittingRef.current = false;
            setSubmitting(false);
            alert(getErrorMessage(err, "Impossible de créer l'exercice"), "Erreur");
        }
    };

    const submitEdit = async (current: Exercise) => {
        const plan = buildExerciseEditPlan(current, form);
        if (plan.error !== undefined) return alert(plan.error, "Erreur");
        if (plan.ops.length === 0) return router.replace(backHref);

        if (submittingRef.current) return;
        submittingRef.current = true;
        setSubmitting(true);
        try {
            await runExerciseEditPlan(current.id, plan.ops);
            toast("Exercice modifié");
            router.replace(backHref);
        } catch (err) {
            let message = getErrorMessage(err, "Impossible de modifier l'exercice");
            // Une partie des modifications est déjà enregistrée : on repart de l'état serveur pour ne pas les rejouer.
            if (err instanceof ExerciseEditPlanError && err.applied > 0) {
                try {
                    const fresh = (await getExercise(current.id)).data;
                    setExercise(fresh);
                    setForm(exerciseToForm(fresh));
                    message += " Certaines modifications ont déjà été enregistrées : le formulaire a été rechargé.";
                } catch {
                    message += " Certaines modifications ont déjà été enregistrées. Rechargez la page avant de réessayer.";
                }
            }
            submittingRef.current = false;
            setSubmitting(false);
            alert(message, "Erreur");
        }
    };

    /** Pré-remplit séries, repos et techniques depuis une séance qui utilise déjà l'exercice. */
    const loadUsage = async (exerciseId: number) => {
        const request = ++prefillRequest.current;
        setSourceUsageId(exerciseId);
        setPrefilling(true);
        try {
            const source = (await getExercise(exerciseId)).data;
            if (request === prefillRequest.current) setForm((f) => prefillFromUsage(f, source));
        } catch (err) {
            if (request === prefillRequest.current) toast(getErrorMessage(err, "Impossible de reprendre les séries"), "error");
        } finally {
            if (request === prefillRequest.current) setPrefilling(false);
        }
    };

    const chooseLibrary = (item: LibraryExercise) => {
        setSelectedLibrary(item);
        setSourceUsageId(null);
        setForm((f) => selectLibraryExercise(f, item));
        const usage = defaultUsage(item);
        if (usage) void loadUsage(usage.exercise_id);
        setStep("sets");
        window.scrollTo({ top: 0 });
    };

    const clearLibrary = () => {
        prefillRequest.current++;
        setPrefilling(false);
        setSelectedLibrary(null);
        setSourceUsageId(null);
        setForm(unlinkLibraryExercise);
    };

    const saveSuperset = (draft: SupersetDraft) => {
        const next =
            supersetIndex === -1 || supersetIndex === null
                ? [...form.supersets, draft]
                : form.supersets.map((s, i) => (i === supersetIndex ? { ...s, ...draft } : s));
        const error = validateSupersets(next);
        if (error) return alert(error, "Erreur");
        set({ supersets: next });
        setSupersetIndex(null);
    };

    const librarySection = selectedLibrary && (
        <Section title="Nom">
            <div className="card card--padded library-selected">
                <span className="library-selected__text">
                    <span className="library-selected__name">{selectedLibrary.name}</span>
                    <span className="library-selected__meta">
                        {selectedLibrary.type === "duration" ? "Durée" : "Répétitions"}
                        {selectedLibrary.usages.length > 0 && ` · ${formatUsageList(selectedLibrary.usages)}`}
                    </span>
                </span>
                <button type="button" className="library-selected__clear" aria-label="Créer un autre exercice" onClick={clearLibrary}>
                    <X size={16} />
                </button>
            </div>
        </Section>
    );

    const nameSection = (
        <Section title="Nom" hint={isEdit && sharedWith ? `Le nom change aussi dans : ${sharedWith}.` : undefined}>
            <div className="card card--padded">
                <input
                    id="exercise-name"
                    aria-label="Nom de l'exercice"
                    className="text-input"
                    placeholder="Squat"
                    value={form.name}
                    maxLength={100}
                    autoComplete="off"
                    autoFocus={!isEdit}
                    onChange={(e) => set({ name: e.target.value })}
                />
            </div>
            {suggestions.length > 0 && (
                <div className="library-suggestions">
                    <span className="library-suggestions__label">Dans ta bibliothèque</span>
                    <ul className="library-suggestions__list">
                        {suggestions.map((item) => (
                            <li key={item.id}>
                                <button type="button" className="library-suggestions__option" onClick={() => chooseLibrary(item)}>
                                    <span className="library-suggestions__name">{item.name}</span>
                                    <span className="library-suggestions__meta">
                                        {item.usages.length > 0 ? formatUsageList(item.usages) : "Pas encore dans une séance"}
                                    </span>
                                </button>
                            </li>
                        ))}
                    </ul>
                </div>
            )}
        </Section>
    );

    const typeSection = (
        <Section title="Type">
            <Segmented label="Type d'exercice" options={TYPE_OPTIONS} value={form.type} onChange={(type) => set({ type })} />
        </Section>
    );

    const sourceSection = selectedLibrary && selectedLibrary.usages.length > 0 && (
        <Section title="Pré-rempli depuis">
            <div className="chip-group" role="group" aria-label="Séance d'origine des séries">
                {selectedLibrary.usages.map((u) => (
                    <Chip
                        key={u.exercise_id}
                        label={formatUsage(u)}
                        selected={sourceUsageId === u.exercise_id}
                        onClick={() => void loadUsage(u.exercise_id)}
                    />
                ))}
            </div>
        </Section>
    );

    const setsSection = (
        <Section title="Séries">
            <div className={isDuration ? "metric-grid metric-grid--2 metric-grid--lead" : "metric-grid"}>
                <MetricInput id="sets" label="Séries" value={form.sets} onChange={(v) => set({ sets: sanitizeIntInput(v, String(maxSetCount(form.type)).length) })} />
                <MetricInput
                    id="weight"
                    label={isDuration ? "Lest" : "Poids"}
                    unit="kg"
                    mode="decimal"
                    optional={isDuration}
                    value={form.weight}
                    onChange={(v) => set({ weight: sanitizeWeightInput(v) })}
                />
                {isDuration ? (
                    <MetricInput
                        id="duration"
                        label="Durée"
                        unit="min"
                        optional
                        value={form.duration}
                        onChange={(v) => set({ duration: sanitizeDurationInput(v) })}
                    />
                ) : (
                    <MetricInput id="reps" label="Reps" value={form.reps} onChange={(v) => set({ reps: sanitizeIntInput(v) })} />
                )}
            </div>
        </Section>
    );

    const restSection = (
        <Section title="Repos">
            <div className="metric-grid metric-grid--full">
                <MetricInput id="rest" label="Entre les séries" unit="min" optional value={form.rest} onChange={(v) => set({ rest: sanitizeDurationInput(v) })} />
            </div>
        </Section>
    );

    const techniquesSection = (
        <Section title="Techniques">
            <div className="stack">
                <OptionCard
                    id="drop"
                    icon={<ArrowDownWideNarrow />}
                    title="Dégressif"
                    checked={form.dropEnabled}
                    onChange={(dropEnabled) => set({ dropEnabled })}
                >
                    <div className="metric-grid metric-grid--2">
                        <MetricInput
                            id="drop-weight"
                            label="Poids"
                            unit="kg"
                            mode="decimal"
                            flat
                            value={form.dropWeight}
                            onChange={(v) => set({ dropWeight: sanitizeWeightInput(v) })}
                        />
                        <MetricInput id="drop-reps" label="Reps" flat value={form.dropReps} onChange={(v) => set({ dropReps: sanitizeIntInput(v) })} />
                    </div>
                </OptionCard>

                <div className={`option-card ${form.supersets.length > 0 ? "option-card--on" : ""}`}>
                    <div className="option-card__head">
                        <IconBox tone={form.supersets.length > 0 ? "orange" : "neutral"}>
                            <Zap />
                        </IconBox>
                        <span className="option-card__text">
                            <span className="option-card__title">Supersets</span>
                        </span>
                    </div>
                    <div className="option-card__body">
                        {form.supersets.length > 0 && (
                            <ul className="superset-list">
                                {form.supersets.map((s, i) => (
                                    <li key={`${s.name}-${i}`} className="superset-list__item">
                                        <button
                                            type="button"
                                            className="superset-list__main"
                                            onClick={() => setSupersetIndex(i)}
                                            aria-label={`Modifier ${s.name}`}
                                        >
                                            <span className="superset-list__name">{s.name}</span>
                                            <span className="superset-list__meta">
                                                {s.weight} kg × {s.reps}
                                            </span>
                                            <Pencil size={14} aria-hidden="true" />
                                        </button>
                                        <button
                                            type="button"
                                            className="superset-list__remove"
                                            aria-label={`Retirer ${s.name}`}
                                            onClick={() => set({ supersets: form.supersets.filter((_, j) => j !== i) })}
                                        >
                                            <X size={16} />
                                        </button>
                                    </li>
                                ))}
                            </ul>
                        )}
                        <AddButton label="Ajouter un superset" onClick={() => setSupersetIndex(-1)} disabled={form.supersets.length >= MAX_SUPERSETS} />
                    </div>
                </div>
            </div>
        </Section>
    );

    const settingsSection = (
        <Section title="Réglages" hint={isEdit && sharedWith ? `Partagés avec : ${sharedWith}.` : undefined}>
            <div className="stack stack--sm">
                <OptionCard id="grip" icon={<HandIcon size={20} />} title="Prise" checked={form.gripEnabled} onChange={(gripEnabled) => set({ gripEnabled })}>
                    <input
                        className="text-input"
                        placeholder="Large, serrée…"
                        aria-label="Type de prise"
                        value={form.grip}
                        maxLength={255}
                        onChange={(e) => set({ grip: e.target.value })}
                    />
                </OptionCard>

                {MACHINE_SETTINGS.map((name) => {
                    const { title, icon: Icon } = MACHINE_SETTING_UI[name];
                    return (
                        <OptionCard
                            key={name}
                            id={`setting-${title.toLowerCase()}`}
                            icon={<Icon />}
                            title={title}
                            checked={form.settings[name].enabled}
                            onChange={(enabled) => setMachine(name, { enabled })}
                        >
                            <Stepper label={title} value={form.settings[name].value} onChange={(value) => setMachine(name, { value })} />
                        </OptionCard>
                    );
                })}
            </div>
        </Section>
    );

    const stepSections: Record<ExerciseStep, ReactNode> = {
        identity: selectedLibrary ? (
            librarySection
        ) : (
            <>
                {nameSection}
                {typeSection}
            </>
        ),
        sets: (
            <>
                {sourceSection}
                {setsSection}
                {restSection}
            </>
        ),
        techniques: techniquesSection,
        settings: settingsSection,
    };

    const stepMeta = EXERCISE_STEP_META[step];

    return (
        <main className="page-shell page-shell--form">
            {isEdit ? (
                <PageHeader title="Modifier l'exercice" backHref={backHref} dismiss />
            ) : (
                <PageHeader
                    title={stepMeta.title}
                    eyebrow={`Nouvel exercice · ${stepIndex + 1}/${steps.length}`}
                    subtitle={stepMeta.hint}
                    backHref={backHref}
                    dismiss
                />
            )}

            {!isEdit && (
                <div className="form-steps" aria-hidden="true">
                    {steps.map((s, i) => (
                        <span key={s} className={`form-steps__item ${i <= stepIndex ? "form-steps__item--done" : ""}`} />
                    ))}
                </div>
            )}

            <form className="exercise-form" onSubmit={handleSubmit} noValidate>
                {isEdit ? (
                    <>
                        {nameSection}
                        {restSection}
                        {!isDuration && techniquesSection}
                        {settingsSection}
                    </>
                ) : (
                    stepSections[step]
                )}

                <StickyFooter>
                    {isEdit ? (
                        <button type="submit" className="btn btn--primary" disabled={!canSubmit}>
                            {submitting ? "Enregistrement…" : "Enregistrer"}
                        </button>
                    ) : (
                        <>
                            <div className="form-steps__actions">
                                {stepIndex > 0 && (
                                    <button type="button" className="btn btn--secondary btn--auto" onClick={goPrevious} aria-label="Étape précédente">
                                        <ArrowLeft size={20} />
                                    </button>
                                )}
                                <button type="submit" className="btn btn--primary" disabled={!canContinue}>
                                    {isLastStep ? (submitting ? "Création…" : "Créer l'exercice") : "Suivant"}
                                </button>
                            </div>
                            {stepMeta.optional && !isLastStep && (
                                <button type="button" className="btn btn--ghost" onClick={skipStep}>
                                    Passer
                                </button>
                            )}
                        </>
                    )}
                </StickyFooter>
            </form>

            {supersetIndex !== null && (
                <SupersetSheet
                    initial={supersetIndex >= 0 ? form.supersets[supersetIndex] : null}
                    onSave={saveSuperset}
                    onClose={() => setSupersetIndex(null)}
                />
            )}
        </main>
    );
}
