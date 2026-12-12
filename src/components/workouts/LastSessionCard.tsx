import { History } from "lucide-react";
import { formatDate } from "@/utils/format.utils";

interface LastSessionCardProps {
    performedAt: string;
    notes: string | null;
}

/** Rappel de la dernière séance : date et commentaire laissé au récapitulatif. */
export default function LastSessionCard({ performedAt, notes }: LastSessionCardProps) {
    return (
        <div className="last-session">
            <p className="last-session__title">
                <History size={14} aria-hidden="true" />
                Dernière fois · {formatDate(new Date(performedAt))}
            </p>
            {notes && <p className="last-session__notes">{notes}</p>}
        </div>
    );
}
