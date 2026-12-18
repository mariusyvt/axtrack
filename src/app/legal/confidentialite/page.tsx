import type { Metadata } from "next";
import PrivacyContent from "@/components/legal/PrivacyContent";

export const metadata: Metadata = {
    title: "Politique de confidentialité — AxTrack",
    description: "Données collectées par AxTrack, finalités, durée de conservation, partage, cookies et exercice de vos droits (RGPD).",
    alternates: { canonical: "/legal/confidentialite" },
};

export default function Page() {
    return (
        <>
            <h1 className="legal-page__title">Politique de confidentialité</h1>
            <PrivacyContent />
        </>
    );
}
