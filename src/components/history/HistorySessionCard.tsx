import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { WorkoutSessionRecord } from "@/types/session.types";
import { sessionHref } from "@/utils/history.utils";
import { formatInteger, formatTotalDuration } from "@/utils/stats.utils";

const DAY_FORMAT = new Intl.DateTimeFormat("fr-FR", { weekday: "short", day: "2-digit", month: "2-digit" });

/** Séance réalisée : carte sombre (`.card`), l'orange restant réservé aux séances à lancer. */
export default function HistorySessionCard({ session }: { session: WorkoutSessionRecord }) {
    const weight = Number(session.total_weight);
    const meta = [
        formatTotalDuration(Number(session.duration_seconds)),
        weight > 0 ? `${formatInteger(weight)} kg` : null,
    ].filter(Boolean);

    return (
        <Link href={sessionHref(session.id)} className="card history-card">
            <span className="history-card__body">
                <span className="history-card__date">{DAY_FORMAT.format(new Date(session.performed_at))}</span>
                <span className="history-card__name">{session.workout.name}</span>
                <span className="history-card__meta">{meta.join(" · ")}</span>
            </span>
            <ChevronRight className="history-card__chevron" size={20} aria-hidden="true" />
        </Link>
    );
}
