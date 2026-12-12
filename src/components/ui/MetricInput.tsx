"use client";

import { moveCaretToEnd } from "@/utils/input.utils";

interface MetricInputProps {
    id: string;
    label: string;
    value: string;
    onChange: (value: string) => void;
    unit?: string;
    /** `decimal` : poids (virgule acceptée), `numeric` : entier. */
    mode?: "decimal" | "numeric";
    placeholder?: string;
    /** Fond sombre, pour une case posée dans une carte. */
    flat?: boolean;
    /** Champ facultatif : rendu plus discret et « – » en indication. */
    optional?: boolean;
}

/** Case numérique avec libellé au-dessus (séries, poids, reps). */
export default function MetricInput({ id, label, value, onChange, unit, mode = "numeric", placeholder, flat, optional }: MetricInputProps) {
    return (
        <label className={`metric-input ${flat ? "metric-input--flat" : ""} ${optional ? "metric-input--optional" : ""}`} htmlFor={id}>
            <span className="metric-input__label">{label}</span>
            <span className="metric-input__control">
                <input
                    id={id}
                    className="metric-input__field"
                    inputMode={mode}
                    placeholder={placeholder ?? (optional ? "–" : "0")}
                    value={value}
                    autoComplete="off"
                    onFocus={moveCaretToEnd}
                    onChange={(e) => onChange(e.target.value)}
                />
                {unit && <span className="metric-input__unit">{unit}</span>}
            </span>
        </label>
    );
}
