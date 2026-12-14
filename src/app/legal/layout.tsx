import Image from "next/image";
import Link from "next/link";
import LegalLinks from "@/components/legal/LegalLinks";

/** Pages légales publiques : sans compte, sur smartphone comme sur ordinateur (pas de landing ni de navbar). */
export default function LegalLayout({ children }: { children: React.ReactNode }) {
    return (
        <div className="legal-layout">
            <header className="legal-layout__header">
                <Link href="/" className="legal-layout__brand">
                    <Image src="/icons/axtrack-192x192.png" alt="" width={32} height={32} className="legal-layout__logo" />
                    AxTrack
                </Link>
            </header>
            <main className="legal-page legal-layout__content">{children}</main>
            <footer className="legal-layout__footer">
                <LegalLinks />
                <p>© {new Date().getFullYear()} AxTrack</p>
            </footer>
        </div>
    );
}
