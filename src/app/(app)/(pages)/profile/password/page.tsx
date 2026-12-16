"use client";

import { FormEvent, useState } from "react";
import { requestPasswordChange } from "@/api/services/user.service";
import { getErrorMessage } from "@/api/config/api.config";
import { useAuth } from "@/hooks/useAuth";
import PageHeader from "@/components/ui/PageHeader";
import Section from "@/components/ui/Section";
import StickyFooter from "@/components/ui/StickyFooter";

export default function ChangePasswordPage() {
    const { user } = useAuth();
    const [sent, setSent] = useState(false);
    const [formError, setFormError] = useState("");
    const [submitting, setSubmitting] = useState(false);

    const handleSubmit = async (e: FormEvent) => {
        e.preventDefault();
        setFormError("");
        setSubmitting(true);
        try {
            await requestPasswordChange();
            setSent(true);
        } catch (err) {
            setFormError(getErrorMessage(err, "Impossible d'envoyer le lien"));
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <main className="page-shell page-shell--form">
            <PageHeader title="Mot de passe" backHref="/profile/account" />

            <form className="page-form" onSubmit={handleSubmit} noValidate>
                <Section title="Modifier le mot de passe">
                    <div className="card card--padded text-block">
                        <p>Pour ta sécurité, on t&apos;envoie un lien de modification à l&apos;adresse :</p>
                        <p>
                            <strong>{user?.email}</strong>
                        </p>
                        <p>
                            Le lien est valable 1 heure. Une fois ton mot de passe changé, tous tes appareils seront
                            déconnectés.
                        </p>
                    </div>
                </Section>

                {sent && (
                    <p className="form-success" role="status">
                        Email envoyé. Ouvre le lien reçu pour choisir ton nouveau mot de passe.
                    </p>
                )}

                {formError && (
                    <p className="form-error" role="alert">
                        {formError}
                    </p>
                )}

                <StickyFooter>
                    <button type="submit" className="btn btn--primary" disabled={submitting}>
                        {submitting ? "Envoi…" : sent ? "Renvoyer le lien" : "Recevoir le lien par email"}
                    </button>
                </StickyFooter>
            </form>
        </main>
    );
}
