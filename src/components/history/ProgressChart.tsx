import { formatDate } from "@/utils/format.utils";
import { formatMetric, Progression } from "@/utils/history.utils";

const WIDTH = 300;
const HEIGHT = 120;
const PAD_X = 8;
const PAD_Y = 12;

/** Courbe de progression en SVG (meilleure série de chaque séance), sans librairie. */
export default function ProgressChart({ progression }: { progression: Progression }) {
    const { points, metric, record } = progression;
    if (points.length === 0) return null;

    const values = points.map((p) => p.value);
    const min = Math.min(...values);
    const max = Math.max(...values);
    const range = max - min || 1;
    const x = (i: number) => (points.length === 1 ? WIDTH / 2 : PAD_X + (i * (WIDTH - 2 * PAD_X)) / (points.length - 1));
    const y = (v: number) => (max === min ? HEIGHT / 2 : HEIGHT - PAD_Y - ((v - min) * (HEIGHT - 2 * PAD_Y)) / range);
    const coords = points.map((p, i) => `${x(i).toFixed(1)},${y(p.value).toFixed(1)}`);
    const line = coords.join(" ");
    const area = `${x(0).toFixed(1)},${HEIGHT} ${line} ${x(points.length - 1).toFixed(1)},${HEIGHT}`;
    const first = points[0];
    const last = points.at(-1)!;

    return (
        <figure className="progress-chart">
            <svg
                viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
                className="progress-chart__svg"
                role="img"
                aria-label={`Progression de ${formatMetric(first.value, metric)} à ${formatMetric(last.value, metric)} sur ${points.length} séance(s)`}
                preserveAspectRatio="none"
            >
                <polygon points={area} className="progress-chart__area" />
                {points.length > 1 && <polyline points={line} className="progress-chart__line" />}
                {points.map((p, i) => (
                    <circle
                        key={p.sessionId}
                        cx={x(i)}
                        cy={y(p.value)}
                        r={p === record ? 4.5 : 3}
                        className={p === record ? "progress-chart__dot progress-chart__dot--record" : "progress-chart__dot"}
                        vectorEffect="non-scaling-stroke"
                    />
                ))}
            </svg>
            <figcaption className="progress-chart__axis" aria-hidden="true">
                <span>{formatDate(new Date(first.date))}</span>
                <span>
                    {formatMetric(min, metric)} – {formatMetric(max, metric)}
                </span>
                <span>{formatDate(new Date(last.date))}</span>
            </figcaption>
        </figure>
    );
}
