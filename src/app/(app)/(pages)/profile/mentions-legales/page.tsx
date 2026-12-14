import PageHeader from "@/components/ui/PageHeader";
import LegalNotice from "@/components/legal/LegalNotice";

export default function LegalNoticePage() {
    return (
        <main className="page-shell legal-page">
            <PageHeader title="Mentions légales" backHref="/profile" />
            <LegalNotice />
        </main>
    );
}
