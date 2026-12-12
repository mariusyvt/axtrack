"use client";

import { ReactNode, useEffect, useRef, useState } from "react";
import { Timer } from "lucide-react";
import { ExerciseSetting } from "@/types/exercise.types";
import { formatDateTime, formatDuration } from "@/utils/format.utils";
import { useElapsed } from "@/hooks/useWorkoutSession";

interface ExerciseCarouselProps {
    name: string;
    updatedAt: string;
    settings: ExerciseSetting[];
    /** Boutons (retour, options) affichés en haut du bloc orange. */
    toolbar: ReactNode;
    /** Le chrono ne tourne que si la séance de cet exercice est en cours. */
    showTimer: boolean;
}

const settingValue = (s: ExerciseSetting) => (s.type === "int" ? s.int_value : s.string_value);
/** « Réglage Banc » → « Banc ». */
const shortName = (name: string) => name.replace(/^Réglage\s+/i, "");

function ElapsedTime() {
    return <>{formatDuration(useElapsed())}</>;
}

const PAGES = ["Informations", "Réglages"];
/** Même valeur que `$secondary` (variables.scss). */
const THEME_COLOR = "#FF3400";

/** En-tête orange à 2 pages : infos de l'exercice puis réglages machine. */
export default function ExerciseCarousel({ name, updatedAt, settings, toolbar, showTimer }: ExerciseCarouselProps) {
    const sectionRef = useRef<HTMLElement>(null);
    const toolbarRef = useRef<HTMLDivElement>(null);
    const trackRef = useRef<HTMLDivElement>(null);
    const [page, setPage] = useState(0);
    const [headerVisible, setHeaderVisible] = useState(true);
    const [compact, setCompact] = useState(false);

    // La bande orange de la barre de statut disparaît quand l'en-tête est passé dessous.
    useEffect(() => {
        const el = sectionRef.current;
        if (!el) return;
        const observer = new IntersectionObserver(([entry]) => setHeaderVisible(entry.isIntersecting), {
            rootMargin: "-12px 0px 0px 0px",
        });
        observer.observe(el);
        return () => observer.disconnect();
    }, []);

    // Barre compacte fixe dès que la barre d'outils passe sous la bande de la barre de statut.
    useEffect(() => {
        const update = () => {
            const toolbar = toolbarRef.current;
            if (!toolbar) return;
            const statusBarHeight = document.querySelector(".status-bar")?.getBoundingClientRect().height ?? 0;
            setCompact(toolbar.getBoundingClientRect().top < statusBarHeight);
        };
        update();
        window.addEventListener("scroll", update, { passive: true });
        window.addEventListener("resize", update);
        return () => {
            window.removeEventListener("scroll", update);
            window.removeEventListener("resize", update);
        };
    }, []);

    // theme-color orange tant que l'en-tête est affiché (Android, iOS < 26).
    useEffect(() => {
        const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
        if (!meta) return;
        const previous = meta.content;
        meta.content = THEME_COLOR;
        return () => {
            meta.content = previous;
        };
    }, []);

    const visibleSettings = settings.filter((s) => s.enabled && settingValue(s) !== null && settingValue(s) !== "");

    const onScroll = () => {
        const el = trackRef.current;
        if (el) setPage(Math.round(el.scrollLeft / el.clientWidth));
    };

    const goTo = (index: number) => {
        const el = trackRef.current;
        el?.scrollTo({ left: index * el.clientWidth, behavior: "smooth" });
    };

    return (
        <section ref={sectionRef} className="exercise-carousel" aria-roledescription="carrousel" aria-label="Informations de l'exercice">
            <div className="exercise-carousel__status-bar" aria-hidden="true" hidden={!headerVisible && !compact} />
            <div className="exercise-carousel__toolbar" ref={toolbarRef} inert={compact}>
                {toolbar}
            </div>
            <div className="exercise-carousel__compact" hidden={!compact}>
                <div className="exercise-carousel__toolbar">
                    {toolbar}
                    <span className="exercise-carousel__compact-title" aria-hidden="true">
                        {name}
                    </span>
                </div>
            </div>

            <div className="exercise-carousel__track no-scrollbar" ref={trackRef} onScroll={onScroll}>
                <div className="exercise-carousel__page" aria-hidden={page !== 0} aria-label={PAGES[0]}>
                    <h1 className="exercise-carousel__title">{name}</h1>
                    <dl className="exercise-carousel__meta">
                        <div className="exercise-carousel__stat">
                            <dt>Dernière modification</dt>
                            <dd>{formatDateTime(updatedAt)}</dd>
                        </div>
                        <div className="exercise-carousel__stat exercise-carousel__stat--end">
                            <dt>
                                <Timer size={12} aria-hidden="true" /> Durée
                            </dt>
                            <dd role="timer">{showTimer ? <ElapsedTime /> : "0:00"}</dd>
                        </div>
                    </dl>
                </div>

                <div className="exercise-carousel__page" aria-hidden={page !== 1} aria-label={PAGES[1]}>
                    {visibleSettings.length === 0 ? (
                        <p className="exercise-carousel__empty">Aucun réglage</p>
                    ) : (
                        <dl className="exercise-carousel__settings">
                            {visibleSettings.map((s) => (
                                <div
                                    key={s.id}
                                    className={`exercise-carousel__setting ${s.type === "string" ? "exercise-carousel__setting--wide" : ""}`}
                                >
                                    <dt>{shortName(s.name)}</dt>
                                    <dd>{settingValue(s)}</dd>
                                </div>
                            ))}
                        </dl>
                    )}
                </div>
            </div>

            <div className="exercise-carousel__dots">
                {PAGES.map((label, i) => (
                    <button
                        key={label}
                        type="button"
                        className={`exercise-carousel__dot ${page === i ? "exercise-carousel__dot--active" : ""}`}
                        aria-label={label}
                        aria-current={page === i}
                        onClick={() => goTo(i)}
                    />
                ))}
            </div>
        </section>
    );
}
