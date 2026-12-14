import PageHeader from "@/components/ui/PageHeader";
import TermsContent from "@/components/legal/TermsContent";
import PrivacyContent from "@/components/legal/PrivacyContent";

export default function CguPage() {
    return (
        <main className="page-shell legal-page">
            <PageHeader title="CGU" backHref="/profile" />

            <h2 className="legal-page__title">Conditions Générales d&apos;Utilisation</h2>
            <TermsContent />

            <h2 className="legal-page__title">Politique de confidentialité</h2>
            <PrivacyContent />
        </main>
    );
}
