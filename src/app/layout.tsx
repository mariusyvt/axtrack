import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import localFont from "next/font/local";
import "@/styles/main.scss";
import { SITE_NAME, SITE_URL } from "@/utils/seo.utils";
import { INSTALL_CAPTURE_SCRIPT, VIEWPORT_FIT_SCRIPT } from "./head-scripts";

const inter = Inter({
    subsets: ["latin"],
    weight: ["400", "500", "600", "700", "800", "900"],
    variable: "--font-inter",
    display: "swap",
});

// Police d'origine d'AxTrack, réservée aux titres.
const mango = localFont({
    src: [
        { path: "../fonts/MangoGrotesque-Medium.ttf", weight: "500", style: "normal" },
        { path: "../fonts/MangoGrotesque-SemiBold.ttf", weight: "600", style: "normal" },
        { path: "../fonts/MangoGrotesque-Bold.ttf", weight: "700", style: "normal" },
        { path: "../fonts/MangoGrotesque-Black.ttf", weight: "900", style: "normal" },
    ],
    variable: "--font-mango",
    display: "swap",
    fallback: ["Arial Narrow", "sans-serif"],
});

export const metadata: Metadata = {
    // Base des URL absolues (canonical, Open Graph) : https://${APP_DOMAIN} en production.
    ...(SITE_URL && { metadataBase: new URL(SITE_URL) }),
    title: SITE_NAME,
    description: "Suivi de musculation : séances, exercices, séries et chrono",
    applicationName: SITE_NAME,
    manifest: "/manifest.json",
    appleWebApp: {
        capable: true,
        title: "AxTrack",
        // Pas "black-translucent" : depuis iOS 26 il ajoute un flou système sous la barre de statut.
        // "default" rend la barre opaque, teintée par theme-color.
        statusBarStyle: "default",
    },
    formatDetection: { telephone: false },
    icons: {
        icon: [
            { url: "/favicon-32.png", type: "image/png", sizes: "32x32" },
            { url: "/icons/axtrack-192x192.png", type: "image/png", sizes: "192x192" },
        ],
        shortcut: "/favicon-32.png",
        apple: "/icons/apple-touch-icon.png",
    },
};

// Pas de viewportFit ici : "cover" est ajouté sur iOS seulement, par VIEWPORT_FIT_SCRIPT.
export const viewport: Viewport = {
    width: "device-width",
    initialScale: 1,
    themeColor: "#1A1A1A",
    colorScheme: "dark",
};

// Coquille commune : l'app (providers, SW, navigation) est montée par (app)/layout.tsx, pas par la landing.
export default function RootLayout({ children }: { children: React.ReactNode }) {
    return (
        <html lang="fr" className={`${inter.variable} ${mango.variable}`}>
            <head>
                <script dangerouslySetInnerHTML={{ __html: VIEWPORT_FIT_SCRIPT }} />
                <script dangerouslySetInnerHTML={{ __html: INSTALL_CAPTURE_SCRIPT }} />
            </head>
            <body>{children}</body>
        </html>
    );
}
