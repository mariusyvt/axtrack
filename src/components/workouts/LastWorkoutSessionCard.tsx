import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { WorkoutSessionRecord } from "@/types/session.types";
import { sessionHref } from "@/utils/history.utils";
import { formatInteger, formatTotalDuration } from "@/utils/stats.utils";

const DAY_FORMAT = new Intl.DateTimeFormat("fr-FR", { weekday: "short", day: "2-digit", month: "2-digit" });

/** Dernière séance réalisée de ce programme : même carte que l'historique, avec le commentaire laissé. */
export default function LastWorkoutSessionCard({ session }: { session: WorkoutSessionRecord }) {
    const weight = Number(session.total_weight);
    const summary = [
        formatTotalDuration(Number(session.duration_seconds)),
        weight > 0 ? `${formatInteger(weight)} kg` : null,
    ].filter(Boolean);

    return (
        <Link href={sessionHref(session.id)} className="card history-card">
            <span className="history-card__body">
                <span className="history-card__date">{DAY_FORMAT.format(new Date(session.performed_at))}</span>
                <span className="history-card__summary">{summary.join(" · ")}</span>
                {session.notes && <span className="history-card__notes">« {session.notes} »</span>}
            </span>
            <ChevronRight className="history-card__chevron" size={20} aria-hidden="true" />
        </Link>
    );
}
