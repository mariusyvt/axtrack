import { CornerDownRight, Plus } from "lucide-react";
import { SessionSet } from "@/types/session.types";
import { getSetValues, summarizeSets } from "@/utils/history.utils";
import { formatInteger } from "@/utils/stats.utils";

function SetValues({ set }: { set: SessionSet }) {
    return (
        <span className="history-sets__values">
            {getSetValues(set).map(({ value, unit }) => (
                <span key={unit || "time"} className="history-sets__value">
                    <strong>{value}</strong>
                    {unit && <span className="history-sets__unit">{unit}</span>}
                </span>
            ))}
        </span>
    );
}

/** Séries réalisées d'un exercice : série principale, puis dégressif et supersets en retrait, et résumé. */
export default function SessionSetList({ sets }: { sets: SessionSet[] }) {
    const summary = summarizeSets(sets);
    const details = [
        `${summary.sets} ${summary.sets > 1 ? "séries" : "série"}`,
        summary.reps > 0 ? `${formatInteger(summary.reps)} reps` : null,
        summary.volume > 0 ? `${formatInteger(summary.volume)} kg soulevés` : null,
    ].filter(Boolean);

    return (
        <div className="history-sets">
            <ul className="history-sets__list">
                {sets.map((set) =>
                    set.kind === "set" ? (
                        <li key={set.id} className="history-sets__row">
                            <span className="history-sets__label">Série {set.set_number}</span>
                            <SetValues set={set} />
                        </li>
                    ) : (
                        <li key={set.id} className="history-sets__row history-sets__row--sub">
                            <span className="history-sets__label">
                                {set.kind === "drop_set" ? (
                                    <>
                                        <CornerDownRight size={14} aria-hidden="true" />
                                        Dégressif
                                    </>
                                ) : (
                                    <>
                                        <Plus size={14} aria-hidden="true" />
                                        {set.superset_name ?? "Superset"}
                                    </>
                                )}
                            </span>
                            <SetValues set={set} />
                        </li>
                    )
                )}
            </ul>
            {summary.sets > 0 && <p className="history-sets__summary">{details.join(" · ")}</p>}
        </div>
    );
}
