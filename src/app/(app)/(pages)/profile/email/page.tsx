"use client";

import { FormEvent, useState } from "react";
import { requestEmailChange } from "@/api/services/user.service";
import { getErrorMessage, getFieldError } from "@/api/config/api.config";
import { useAuth } from "@/hooks/useAuth";
import { isValidEmail } from "@/utils/validation.utils";
import PageHeader from "@/components/ui/PageHeader";
import Section from "@/components/ui/Section";
import Field from "@/components/ui/Field";
import StickyFooter from "@/components/ui/StickyFooter";

export default function ChangeEmailPage() {
    const { user } = useAuth();
    const [email, setEmail] = useState("");
    const [error, setError] = useState("");
    const [formError, setFormError] = useState("");
    const [sent, setSent] = useState(false);
    const [submitting, setSubmitting] = useState(false);

    const handleSubmit = async (e: FormEvent) => {
        e.preventDefault();
        setError("");
        setFormError("");
        const next = email.trim().toLowerCase();
        if (!isValidEmail(next)) return setError("Format d'email invalide");
        if (next === user?.email.toLowerCase()) return setError("C'est déjà ton adresse email");

        setSubmitting(true);
        try {
            await requestEmailChange(next);
            setSent(true);
        } catch (err) {
            const fieldError = getFieldError(err, "email");
            if (fieldError) setError(fieldError);
            else setFormError(getErrorMessage(err, "Impossible de modifier l'email"));
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <main className="page-shell page-shell--form">
            <PageHeader title="Adresse email" backHref="/profile/account" />

            {sent ? (
                <p className="form-success" role="status">
                    Un lien de confirmation a été envoyé à <strong>{user?.email}</strong>. Clique dessus, puis valide le lien
                    reçu sur <strong>{email.trim().toLowerCase()}</strong>. Ton email ne change qu&apos;après ces deux étapes.
                </p>
            ) : (
                <form className="page-form" onSubmit={handleSubmit} noValidate>
                    <Section title="Modifier l'email">
                        <div className="card card--padded form-stack">
                            <p>
                                Pour ta sécurité, il faudra confirmer depuis ton adresse actuelle (<strong>{user?.email}</strong>),
                                puis depuis la nouvelle.
                            </p>
                            <Field label="Nouvelle adresse" htmlFor="email" error={error}>
                                <input
                                    id="email"
                                    type="email"
                                    className="text-input"
                                    placeholder="ton@email.com"
                                    autoComplete="email"
                                    autoCapitalize="none"
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                />
                            </Field>
                        </div>
                    </Section>

                    {formError && (
                        <p className="form-error" role="alert">
                            {formError}
                        </p>
                    )}

                    <StickyFooter>
                        <button type="submit" className="btn btn--primary" disabled={submitting || !email.trim()}>
                            {submitting ? "Envoi…" : "Envoyer le lien de confirmation"}
                        </button>
                    </StickyFooter>
                </form>
            )}
        </main>
    );
}
