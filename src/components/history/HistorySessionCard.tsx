import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { WorkoutSessionRecord } from "@/types/session.types";
import { scoreToDifficulty } from "@/utils/difficulty.utils";
import { formatInteger, formatTotalDuration } from "@/utils/stats.utils";

const DAY_FORMAT = new Intl.DateTimeFormat("fr-FR", { weekday: "short", day: "2-digit", month: "2-digit" });

/** Ligne de l'historique : séance, date, durée, charge, difficulté et début du commentaire (sauf en `compact`). */
export default function HistorySessionCard({ session, compact }: { session: WorkoutSessionRecord; compact?: boolean }) {
    const difficulty = scoreToDifficulty(session.difficulty);
    const meta = [
        formatTotalDuration(Number(session.duration_seconds)),
        Number(session.total_weight) > 0 ? `${formatInteger(Number(session.total_weight))} kg` : null,
        difficulty,
    ].filter(Boolean);

    return (
        <Link href={`/history/${session.id}`} className={`history-card ${compact ? "history-card--compact" : ""}`}>
            <span className="history-card__body">
                <span className="history-card__head">
                    <span className="history-card__name">{session.workout.name}</span>
                    <span className="history-card__date">{DAY_FORMAT.format(new Date(session.performed_at))}</span>
                </span>
                <span className="history-card__meta">{meta.join(" · ")}</span>
                {!compact && session.notes && <span className="history-card__notes">« {session.notes} »</span>}
            </span>
            <ChevronRight className="history-card__chevron" size={20} aria-hidden="true" />
        </Link>
    );
}
