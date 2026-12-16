"use client";

import { Minus, Plus } from "lucide-react";

interface StepperProps {
    value: number;
    onChange: (value: number) => void;
    min?: number;
    max?: number;
    label: string;
}

/** Sélecteur − valeur + (bornes `min`/`max`, 0–10 par défaut). */
export default function Stepper({ value, onChange, min = 0, max = 10, label }: StepperProps) {
    return (
        <div className="stepper" role="group" aria-label={label}>
            <button
                type="button"
                className="stepper__button"
                aria-label={`${label} : diminuer`}
                disabled={value <= min}
                onClick={() => onChange(Math.max(min, value - 1))}
            >
                <Minus size={18} />
            </button>
            <output className="stepper__value" aria-live="polite">
                {value}
            </output>
            <button
                type="button"
                className="stepper__button"
                aria-label={`${label} : augmenter`}
                disabled={value >= max}
                onClick={() => onChange(Math.min(max, value + 1))}
            >
                <Plus size={18} />
            </button>
        </div>
    );
}
