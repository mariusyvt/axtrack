import type { Metadata } from "next";
import LegalNotice from "@/components/legal/LegalNotice";

export const metadata: Metadata = { title: "Mentions légales — AxTrack" };

export default function Page() {
    return (
        <>
            <h1 className="legal-page__title">Mentions légales</h1>
            <LegalNotice />
        </>
    );
}
