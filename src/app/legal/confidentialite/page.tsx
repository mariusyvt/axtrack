import type { Metadata } from "next";
import PrivacyContent from "@/components/legal/PrivacyContent";

export const metadata: Metadata = { title: "Politique de confidentialité — AxTrack" };

export default function Page() {
    return (
        <>
            <h1 className="legal-page__title">Politique de confidentialité</h1>
            <PrivacyContent />
        </>
    );
}
