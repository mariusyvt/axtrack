"use client";

import { PointerEvent as ReactPointerEvent, useRef, useState } from "react";
import { ArrowDownWideNarrow, Check, Zap } from "lucide-react";
import { ExerciseSet, SetKind } from "@/types/exercise.types";
import { SetGroup } from "@/utils/workout.utils";
import { moveCaretToEnd } from "@/utils/input.utils";
import { PreviousValues } from "@/utils/session-history.utils";

export type SetField = "weight" | "reps" | "duration_seconds";

export interface SetCell {
    kind: SetKind;
    row: ExerciseSet;
    /** Nom du superset (affiché en petit). */
    label?: string;
}

/** État visuel d'une série par rapport à la série active (première non cochée). */
export type SetStatus = "done" | "active" | "upcoming";

interface SetRowProps {
    group: SetGroup;
    status: SetStatus;
    /** Série cochée : non éditable. */
    checked: boolean;
    getValue: (cell: SetCell, field: SetField) => string;
    onChange: (cell: SetCell, field: SetField, value: string) => void;
    onBlur: (cell: SetCell, field: SetField) => void;
    onToggle: () => void;
    onDelete: () => void;
    /** Deuxième colonne de la série : répétitions, ou durée pour un exercice `duration`. */
    valueField?: "reps" | "duration_seconds";
    /** Valeurs de la dernière séance, affichées en gris sous la ligne. */
    getPrevious?: (cell: SetCell) => PreviousValues | null;
}

const FIELD_UI: Record<SetField, { unit: string; aria: string; inputMode: "decimal" | "numeric" }> = {
    weight: { unit: "kg", aria: "poids (kg)", inputMode: "decimal" },
    reps: { unit: "reps", aria: "répétitions", inputMode: "numeric" },
    duration_seconds: { unit: "min", aria: "durée (minutes:secondes)", inputMode: "numeric" },
};

const DELETE_WIDTH = 96;
const DRAG_THRESHOLD = 10;

/**
 * Ligne du tableau des séries : n° / poids / reps / coche, puis sous-lignes
 * dégressif et supersets. Swipe à gauche (ou tap sur le n°) pour « Supprimer ».
 */
export default function SetRow({ group, status, checked, getValue, onChange, onBlur, onToggle, onDelete, valueField = "reps", getPrevious }: SetRowProps) {
    const [offset, setOffset] = useState(0);
    const [dragging, setDragging] = useState(false);
    const start = useRef<{ x: number; y: number; base: number; active: boolean } | null>(null);

    const cells: SetCell[] = [
        { kind: "sets", row: group.set },
        ...(group.dropSet ? [{ kind: "drop-sets" as const, row: group.dropSet }] : []),
        ...group.supersets.map((s) => ({ kind: "supersets" as const, row: s, label: s.name })),
    ];

    const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
        if (e.pointerType === "mouse" && e.button !== 0) return;
        start.current = { x: e.clientX, y: e.clientY, base: offset, active: false };
    };

    const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
        const s = start.current;
        if (!s) return;
        const dx = e.clientX - s.x;
        const dy = e.clientY - s.y;
        if (!s.active) {
            if (Math.abs(dx) < DRAG_THRESHOLD || Math.abs(dx) < Math.abs(dy)) {
                if (Math.abs(dy) > DRAG_THRESHOLD) start.current = null;
                return;
            }
            s.active = true;
            setDragging(true);
            e.currentTarget.setPointerCapture(e.pointerId);
        }
        setOffset(Math.min(0, Math.max(-DELETE_WIDTH * 1.3, s.base + dx)));
    };

    const onPointerEnd = () => {
        const s = start.current;
        start.current = null;
        if (!s?.active) return;
        setDragging(false);
        setOffset((o) => (o < -DELETE_WIDTH / 2 ? -DELETE_WIDTH : 0));
    };

    const open = offset !== 0;

    return (
        <li className={`set-row set-row--${status} ${checked ? "set-row--checked" : ""} ${open ? "set-row--open" : ""}`}>
            <button
                type="button"
                className="set-row__delete"
                onClick={() => {
                    setOffset(0);
                    onDelete();
                }}
                tabIndex={open ? 0 : -1}
                aria-hidden={!open}
            >
                Supprimer
            </button>
            <div
                className={`set-row__content ${dragging ? "set-row__content--dragging" : ""}`}
                style={{ transform: `translateX(${offset}px)` }}
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerEnd}
                onPointerCancel={onPointerEnd}
            >
                {cells.map((cell, i) => {
                    const main = i === 0;
                    const name = cell.label ?? (cell.kind === "drop-sets" ? "Dégressif" : "Série");
                    const previous = getPrevious?.(cell) ?? null;
                    return (
                        <div key={`${cell.kind}-${cell.row.id}`} className={`set-line ${main ? "" : `set-line--sub set-line--${cell.kind}`}`}>
                            {!main && <span className="set-line__caption">{name}</span>}
                            <div className="set-line__grid">
                                {main ? (
                                    <button
                                        type="button"
                                        className="set-line__number"
                                        aria-label={`Série ${group.setNumber} : afficher l'action Supprimer`}
                                        aria-expanded={open}
                                        onClick={() => setOffset((o) => (o === 0 ? -DELETE_WIDTH : 0))}
                                    >
                                        {group.setNumber}
                                    </button>
                                ) : (
                                    <span className="set-line__badge" aria-hidden="true">
                                        {cell.kind === "drop-sets" ? <ArrowDownWideNarrow size={16} /> : <Zap size={16} />}
                                    </span>
                                )}
                                {(["weight", main ? valueField : "reps"] as const).map((field) => {
                                    const inputId = `${cell.kind}-${cell.row.id}-${field}`;
                                    return (
                                        <label key={field} className="set-input" htmlFor={inputId}>
                                            <input
                                                id={inputId}
                                                className="set-input__field"
                                                inputMode={FIELD_UI[field].inputMode}
                                                maxLength={7}
                                                autoComplete="off"
                                                value={getValue(cell, field)}
                                                readOnly={checked}
                                                aria-label={`${name} ${group.setNumber} – ${FIELD_UI[field].aria}`}
                                                onFocus={moveCaretToEnd}
                                                onChange={(e) => onChange(cell, field, e.target.value)}
                                                onBlur={() => onBlur(cell, field)}
                                            />
                                            <span className="set-input__unit">{FIELD_UI[field].unit}</span>
                                        </label>
                                    );
                                })}
                                {main ? (
                                    <button
                                        type="button"
                                        role="checkbox"
                                        aria-checked={checked}
                                        aria-label={`Série ${group.setNumber} terminée`}
                                        className={`set-line__check ${checked ? "set-line__check--checked" : ""}`}
                                        onClick={onToggle}
                                    >
                                        <Check size={18} strokeWidth={3} />
                                    </button>
                                ) : (
                                    <span aria-hidden="true" />
                                )}
                            </div>
                            {previous && (
                                <p className="set-line__grid set-line__previous">
                                    <span className="visually-hidden">Dernière fois :</span>
                                    <span aria-hidden="true" />
                                    <span>{previous.weight}</span>
                                    <span>{previous.value}</span>
                                </p>
                            )}
                        </div>
                    );
                })}
            </div>
        </li>
    );
}
