import type { Metadata } from "next";
import Image from "next/image";
import { Suspense } from "react";
import { CalendarDays, ChartColumn, ChevronRight, ListChecks, Smartphone, Timer } from "lucide-react";
import LandingQrCode from "@/components/landing/LandingQrCode";
import LandingStatus from "@/components/landing/LandingStatus";
import LegalLinks from "@/components/legal/LegalLinks";
import { SITE_DESCRIPTION as DESCRIPTION, SITE_NAME, SITE_TITLE as TITLE, SITE_URL } from "@/utils/seo.utils";

export const metadata: Metadata = {
    title: TITLE,
    description: DESCRIPTION,
    // Servie sur "/" (et toute URL de l'app hors smartphone) : une seule URL à indexer.
    alternates: { canonical: "/" },
    robots: { index: true, follow: true },
    // La landing (ordinateur, tablette) ne doit pas proposer l'installation de la PWA.
    manifest: null,
    openGraph: {
        title: TITLE,
        description: DESCRIPTION,
        url: "/",
        siteName: SITE_NAME,
        locale: "fr_FR",
        type: "website",
        images: [{ url: "/icons/axtrack-512x512.png", width: 512, height: 512, alt: SITE_NAME }],
    },
    twitter: { card: "summary", title: TITLE, description: DESCRIPTION, images: ["/icons/axtrack-512x512.png"] },
};

/** Données structurées (schema.org) : permettent à Google de comprendre qu'il s'agit d'une application. */
const JSON_LD = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: SITE_NAME,
    description: DESCRIPTION,
    ...(SITE_URL && { url: SITE_URL, image: `${SITE_URL}/icons/axtrack-512x512.png` }),
    applicationCategory: "HealthApplication",
    operatingSystem: "iOS, Android",
    inLanguage: "fr",
    offers: { "@type": "Offer", price: "0", priceCurrency: "EUR" },
};

const FEATURES = [
    {
        icon: CalendarDays,
        title: "Séances planifiées",
        text: "Organise tes séances par jour de la semaine et retrouve celle du jour dès l'ouverture.",
    },
    {
        icon: ListChecks,
        title: "Exercices détaillés",
        text: "Séries, poids, reps, dégressifs, supersets et réglages machine pour chaque exercice.",
    },
    {
        icon: Timer,
        title: "Chrono et repos",
        text: "Un chrono de séance qui tient même si tu fermes l'app, et un minuteur de repos entre les séries.",
    },
    {
        icon: ChartColumn,
        title: "Statistiques de la semaine",
        text: "Nombre de séances, durée totale et charge soulevée, semaine après semaine.",
    },
];

const STEPS = [
    { title: "Ouvre AxTrack sur ton téléphone", text: "Scanne le QR code ci-dessus avec l'appareil photo." },
    {
        title: "Ajoute-la à l'écran d'accueil",
        text: "iPhone : Partager → « Sur l'écran d'accueil ». Android : menu ⋮ → « Installer l'application ».",
    },
    { title: "Lance ta première séance", text: "Crée ton compte, ajoute une séance et tes exercices, c'est parti." },
];

const WEEK = [
    { label: "L", date: 8, planned: true },
    { label: "M", date: 9 },
    { label: "M", date: 10, planned: true, today: true },
    { label: "J", date: 11 },
    { label: "V", date: 12, planned: true },
    { label: "S", date: 13 },
    { label: "D", date: 14 },
];

/** Aperçu statique de l'écran d'accueil, en HTML/CSS. */
function PhonePreview() {
    return (
        <div className="landing-phone" aria-hidden="true">
            <div className="landing-phone__screen">
                <span className="landing-phone__notch" />
                <p className="landing-phone__title">Accueil</p>
                <ul className="landing-phone__week">
                    {WEEK.map((day) => (
                        <li key={day.date} className={`landing-phone__day ${day.today ? "landing-phone__day--today" : ""}`}>
                            <span className="landing-phone__day-label">{day.label}</span>
                            <span className="landing-phone__day-date">{day.date}</span>
                            {day.planned && <span className="landing-phone__day-dot" />}
                        </li>
                    ))}
                </ul>
                <p className="landing-phone__label">Aujourd'hui</p>
                <div className="landing-phone__workout">
                    <span className="landing-phone__workout-name">Bras</span>
                    <ChevronRight size={22} />
                </div>
                <p className="landing-phone__label">Cette semaine</p>
                <div className="landing-phone__stats">
                    <div className="landing-phone__stat">
                        <span className="landing-phone__stat-label">Séances</span>
                        <span className="landing-phone__stat-value">3</span>
                    </div>
                    <div className="landing-phone__stat">
                        <span className="landing-phone__stat-label">Durée</span>
                        <span className="landing-phone__stat-value">2 h 45</span>
                    </div>
                    <div className="landing-phone__stat landing-phone__stat--wide">
                        <span className="landing-phone__stat-label">Charge soulevée</span>
                        <span className="landing-phone__stat-value">
                            12 480<span className="landing-phone__stat-unit">kg</span>
                        </span>
                    </div>
                </div>
                <span className="landing-phone__nav" />
            </div>
        </div>
    );
}

/** Landing ordinateur / tablette (le middleware y réécrit les URL de l'app hors smartphone). */
export default function LandingPage() {
    return (
        <div className="landing">
            <script
                type="application/ld+json"
                // Échappe "<" pour qu'aucune valeur ne puisse fermer la balise script.
                dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD).replace(/</g, "\\u003c") }}
            />
            <header className="landing__header landing__container">
                <Image src="/icons/axtrack-192x192.png" alt="" width={40} height={40} className="landing__logo" priority />
                <span className="landing__brand">AxTrack</span>
            </header>

            <main className="landing__main">
                <section className="landing-hero landing__container">
                    <div className="landing-hero__content">
                        <Suspense fallback={null}>
                            <LandingStatus />
                        </Suspense>
                        <h1 className="landing-hero__title">Suis tes séances de muscu, simplement.</h1>
                        <p className="landing-hero__subtitle">
                            AxTrack t'accompagne à la salle : tes séances de la semaine, tes exercices et leurs séries, un chrono et un
                            minuteur de repos, puis tes statistiques.
                        </p>

                        <div className="landing-install">
                            <LandingQrCode />
                            <div className="landing-install__text">
                                <p className="landing-install__title">
                                    <Smartphone size={20} aria-hidden="true" />
                                    AxTrack s'utilise sur ton téléphone
                                </p>
                                <p className="landing-install__description">
                                    Scanne le QR code avec ton téléphone, puis ajoute AxTrack à ton écran d'accueil.
                                </p>
                            </div>
                        </div>
                    </div>
                    <PhonePreview />
                </section>

                <section className="landing-section landing__container" aria-labelledby="landing-features">
                    <h2 id="landing-features" className="landing-section__title">
                        Tout ton entraînement, au même endroit
                    </h2>
                    <ul className="landing-features">
                        {FEATURES.map(({ icon: Icon, title, text }) => (
                            <li key={title} className="landing-feature">
                                <span className="landing-feature__icon">
                                    <Icon size={22} aria-hidden="true" />
                                </span>
                                <h3 className="landing-feature__title">{title}</h3>
                                <p className="landing-feature__text">{text}</p>
                            </li>
                        ))}
                    </ul>
                </section>

                <section className="landing-section landing__container" aria-labelledby="landing-steps">
                    <h2 id="landing-steps" className="landing-section__title">
                        Installe-la en 3 étapes
                    </h2>
                    <ol className="landing-steps">
                        {STEPS.map(({ title, text }, index) => (
                            <li key={title} className="landing-step">
                                <span className="landing-step__number" aria-hidden="true">
                                    {index + 1}
                                </span>
                                <h3 className="landing-step__title">{title}</h3>
                                <p className="landing-step__text">{text}</p>
                            </li>
                        ))}
                    </ol>
                </section>
            </main>

            <footer className="landing__footer landing__container">
                <span>© {new Date().getFullYear()} AxTrack</span>
                <LegalLinks />
            </footer>
        </div>
    );
}
