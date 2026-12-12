import Link from "next/link";
import { History } from "lucide-react";
import { formatDate } from "@/utils/format.utils";

interface LastSessionCardProps {
    performedAt: string;
    notes: string | null;
    /** Lien « Voir tout » vers l'historique. */
    href?: string;
}

/** Rappel de la dernière séance : date et commentaire laissé au récapitulatif. */
export default function LastSessionCard({ performedAt, notes, href }: LastSessionCardProps) {
    return (
        <div className="last-session">
            <p className="last-session__title">
                <History size={14} aria-hidden="true" />
                Dernière fois · {formatDate(new Date(performedAt))}
                {href && (
                    <Link href={href} className="history-link last-session__link">
                        Voir tout
                    </Link>
                )}
            </p>
            {notes && <p className="last-session__notes">{notes}</p>}
        </div>
    );
}
