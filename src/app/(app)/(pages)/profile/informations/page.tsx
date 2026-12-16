"use client";

import { FormEvent, useState } from "react";
import { updateMe } from "@/api/services/user.service";
import { getErrorMessage } from "@/api/config/api.config";
import { useAuth } from "@/hooks/useAuth";
import { useFeedback } from "@/hooks/useFeedback";
import { UpdateUserPayload, User } from "@/types/user.types";
import PageHeader from "@/components/ui/PageHeader";
import Section from "@/components/ui/Section";
import Field from "@/components/ui/Field";
import StickyFooter from "@/components/ui/StickyFooter";
import { toLocalIsoDate } from "@/utils/format.utils";

function InformationsForm({ user }: { user: User }) {
    const { setUser } = useAuth();
    const { alert, toast } = useFeedback();
    const [lastName, setLastName] = useState(user.last_name);
    const [firstName, setFirstName] = useState(user.first_name);
    const [birthDate, setBirthDate] = useState(user.birth_date ?? "");
    const [saving, setSaving] = useState(false);

    const payload: UpdateUserPayload = {};
    if (lastName.trim() !== user.last_name) payload.last_name = lastName.trim();
    if (firstName.trim() !== user.first_name) payload.first_name = firstName.trim();
    if (birthDate !== (user.birth_date ?? "")) payload.birth_date = birthDate || null;
    const dirty = Object.keys(payload).length > 0;

    const handleSubmit = async (e: FormEvent) => {
        e.preventDefault();
        if (!dirty || saving) return;
        if (!lastName.trim()) return alert("Le champ « Nom » ne peut pas être vide", "Erreur");
        if (!firstName.trim()) return alert("Le champ « Prénom » ne peut pas être vide", "Erreur");
        if (birthDate && birthDate > toLocalIsoDate()) return alert("La date de naissance ne peut pas être dans le futur", "Erreur");

        setSaving(true);
        try {
            const res = await updateMe(payload);
            setUser(res.data);
            setLastName(res.data.last_name);
            setFirstName(res.data.first_name);
            setBirthDate(res.data.birth_date ?? "");
            toast("Informations enregistrées");
        } catch (err) {
            await alert(getErrorMessage(err, "Impossible d'enregistrer les modifications"), "Erreur");
        } finally {
            setSaving(false);
        }
    };

    return (
        <form className="page-form" onSubmit={handleSubmit} noValidate>
            <Section title="Identité">
                <div className="card card--padded form-stack">
                    <div className="form-row">
                        <Field label="Nom" htmlFor="last_name">
                            <input
                                id="last_name"
                                className="text-input"
                                value={lastName}
                                maxLength={100}
                                autoComplete="family-name"
                                onChange={(e) => setLastName(e.target.value)}
                            />
                        </Field>
                        <Field label="Prénom" htmlFor="first_name">
                            <input
                                id="first_name"
                                className="text-input"
                                value={firstName}
                                maxLength={100}
                                autoComplete="given-name"
                                onChange={(e) => setFirstName(e.target.value)}
                            />
                        </Field>
                    </div>
                    <Field label="Date de naissance" htmlFor="birth_date">
                        <input
                            id="birth_date"
                            type="date"
                            className="text-input"
                            value={birthDate}
                            max={toLocalIsoDate()}
                            autoComplete="bday"
                            onChange={(e) => setBirthDate(e.target.value)}
                        />
                    </Field>
                </div>
            </Section>

            <StickyFooter>
                <button type="submit" className="btn btn--primary" disabled={!dirty || saving}>
                    {saving ? "Enregistrement…" : "Enregistrer"}
                </button>
            </StickyFooter>
        </form>
    );
}

export default function InformationsPage() {
    const { user } = useAuth();
    if (!user) return null;

    return (
        <main className="page-shell page-shell--form">
            <PageHeader title="Informations personnelles" backHref="/profile/account" />
            <InformationsForm user={user} />
        </main>
    );
}
