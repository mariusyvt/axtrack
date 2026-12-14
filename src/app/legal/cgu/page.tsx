import type { Metadata } from "next";
import TermsContent from "@/components/legal/TermsContent";

export const metadata: Metadata = { title: "Conditions générales d’utilisation — AxTrack" };

export default function Page() {
    return (
        <>
            <h1 className="legal-page__title">Conditions générales d’utilisation</h1>
            <TermsContent />
        </>
    );
}
