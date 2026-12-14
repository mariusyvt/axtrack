import Link from "next/link";
import { LEGAL_LINKS } from "@/utils/constants";

/** Liens vers les pages légales publiques (pied de page de la landing et des pages légales). */
export default function LegalLinks({ className = "" }: { className?: string }) {
    return (
        <nav className={`legal-links ${className}`} aria-label="Informations légales">
            {LEGAL_LINKS.map(({ href, label }) => (
                <Link key={href} href={href}>
                    {label}
                </Link>
            ))}
        </nav>
    );
}
