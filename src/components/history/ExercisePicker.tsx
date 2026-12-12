"use client";

import { useMemo, useState } from "react";
import { Check, ChevronDown, Search } from "lucide-react";
import BottomSheet from "@/components/ui/BottomSheet";
import IconInput from "@/components/ui/IconInput";
import { PerformedExercise } from "@/types/session.types";

interface ExercisePickerProps {
    exercises: PerformedExercise[];
    value: number | null;
    onChange: (exerciseId: number) => void;
}

const normalize = (s: string) =>
    s
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase();

/** Sélecteur d'exercice : bouton façon champ qui ouvre un panneau avec recherche. */
export default function ExercisePicker({ exercises, value, onChange }: ExercisePickerProps) {
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState("");
    const selected = exercises.find((e) => e.exercise_id === value);
    const filtered = useMemo(
        () => exercises.filter((e) => normalize(e.exercise_name).includes(normalize(query.trim()))),
        [exercises, query]
    );

    const close = () => {
        setOpen(false);
        setQuery("");
    };

    return (
        <>
            <button type="button" className="history-picker" onClick={() => setOpen(true)} aria-haspopup="dialog">
                <span className="history-picker__label">Exercice</span>
                <span className="history-picker__value">{selected?.exercise_name ?? "Choisir un exercice"}</span>
                <ChevronDown size={20} aria-hidden="true" />
            </button>

            <BottomSheet open={open} onClose={close} title="Choisir un exercice">
                {exercises.length > 6 && (
                    <IconInput
                        icon={Search}
                        type="search"
                        placeholder="Rechercher"
                        aria-label="Rechercher un exercice"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                    />
                )}
                <ul className="history-picker__list">
                    {filtered.map((e) => (
                        <li key={e.exercise_id}>
                            <button
                                type="button"
                                className={`history-picker__option ${e.exercise_id === value ? "history-picker__option--selected" : ""}`}
                                aria-pressed={e.exercise_id === value}
                                onClick={() => {
                                    onChange(e.exercise_id);
                                    close();
                                }}
                            >
                                <span>{e.exercise_name}</span>
                                {e.exercise_id === value && <Check size={18} aria-hidden="true" />}
                            </button>
                        </li>
                    ))}
                    {filtered.length === 0 && <li className="hint">Aucun exercice trouvé</li>}
                </ul>
            </BottomSheet>
        </>
    );
}
