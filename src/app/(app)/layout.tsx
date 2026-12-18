import type { Metadata } from "next";
import AppShell from "./AppShell";

// App privée, rendue côté client derrière une connexion : rien à indexer.
// Les robots reçoivent la landing (middleware), qui a ses propres métadonnées.
export const metadata: Metadata = { robots: { index: false, follow: false } };

/** Application mobile : providers, service worker, bottom navbar. La landing n'en dépend pas. */
export default function AppLayout({ children }: { children: React.ReactNode }) {
    return (
        <>
            <div className="status-bar" aria-hidden="true" />
            <AppShell>{children}</AppShell>
        </>
    );
}
