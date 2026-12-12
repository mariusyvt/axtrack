"use client";

import { Hourglass, Play, Square } from "lucide-react";
import { useRestTimer } from "@/hooks/useRestTimer";
import { formatSetDuration } from "@/utils/format.utils";
import { getRestProgress } from "@/utils/rest-timer.utils";
import { hapticTap } from "@/utils/haptics.utils";
import IconBox from "@/components/ui/IconBox";

interface RestTimerProps {
    exerciseId: number;
    /** Temps de repos de l'exercice (secondes). */
    durationSeconds: number;
}

/** Carte du minuteur de repos : lancer / arrêter et décompte (vibration et toast de fin gérés par `RestTimerProvider`). */
export default function RestTimer({ exerciseId, durationSeconds }: RestTimerProps) {
    const { running, remaining, total, start, stop } = useRestTimer(exerciseId, durationSeconds);

    const toggle = () => {
        hapticTap();
        if (running) stop();
        else start();
    };

    return (
        <div className={`rest-timer ${running ? "rest-timer--running" : ""}`}>
            <IconBox tone={running ? "orange" : "neutral"}>
                <Hourglass />
            </IconBox>
            <div className="rest-timer__info">
                <span className="rest-timer__label">{running ? "Repos en cours" : "Repos"}</span>
                <span className="rest-timer__time" role="timer" aria-live="off">
                    {formatSetDuration(remaining)}
                </span>
            </div>
            <button
                type="button"
                className={`btn btn--auto ${running ? "btn--secondary" : "btn--primary"} rest-timer__btn`}
                onClick={toggle}
            >
                {running ? <Square size={16} aria-hidden="true" /> : <Play size={16} aria-hidden="true" />}
                {running ? "Arrêter" : "Lancer"}
            </button>
            <span
                className="rest-timer__progress"
                aria-hidden="true"
                style={{ transform: `scaleX(${running ? getRestProgress(remaining, total) : 0})` }}
            />
        </div>
    );
}
