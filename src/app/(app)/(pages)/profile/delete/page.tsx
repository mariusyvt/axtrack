"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { deleteMe } from "@/api/services/user.service";
import { getErrorMessage } from "@/api/config/api.config";
import { useAuth } from "@/hooks/useAuth";
import { useFeedback } from "@/hooks/useFeedback";
import { TriangleAlert } from "lucide-react";
import PageHeader from "@/components/ui/PageHeader";
import Field from "@/components/ui/Field";
import IconBox from "@/components/ui/IconBox";

const CONFIRMATION_WORD = "SUPPRIMER";

export default function DeleteAccountPage() {
    const router = useRouter();
    const { logout } = useAuth();
    const { confirm, alert, toast } = useFeedback();
    const [typed, setTyped] = useState("");
    const [submitting, setSubmitting] = useState(false);

    const canDelete = typed.trim() === CONFIRMATION_WORD;

    const handleSubmit = async (e: FormEvent) => {
        e.preventDefault();
        if (!canDelete) return;
        const ok = await confirm({
            title: "Supprimer le compte",
            message: "Cette action est définitive. Toutes tes données seront supprimées.",
            confirmLabel: "Supprimer",
            destructive: true,
        });
        if (!ok) return;

        setSubmitting(true);
        try {
            await deleteMe();
            toast("Ton compte a été supprimé");
            await logout();
            router.replace("/signin");
        } catch (err) {
            setSubmitting(false);
            await alert(getErrorMessage(err, "Impossible de supprimer le compte"), "Erreur");
        }
    };

    return (
        <main className="page-shell delete-page">
            <PageHeader title="Supprimer le compte" backHref="/profile/account" />

            <div className="danger-card">
                <IconBox tone="danger">
                    <TriangleAlert />
                </IconBox>
                <div className="text-block">
                    <p>
                        La suppression de ton compte est <strong>définitive</strong>. Seront effacés :
                    </p>
                    <ul>
                        <li>tes informations personnelles ;</li>
                        <li>toutes tes séances, exercices, séries et réglages ;</li>
                        <li>l&apos;historique de tes entraînements.</li>
                    </ul>
                </div>
            </div>

            <form className="form-stack" onSubmit={handleSubmit} noValidate>
                <div className="card card--padded">
                    <Field label={`Tape ${CONFIRMATION_WORD} pour confirmer`} htmlFor="delete-confirm">
                        <input
                            id="delete-confirm"
                            className="text-input"
                            placeholder={CONFIRMATION_WORD}
                            autoCapitalize="characters"
                            autoComplete="off"
                            value={typed}
                            onChange={(e) => setTyped(e.target.value)}
                        />
                    </Field>
                </div>
                <button type="submit" className="btn btn--danger" disabled={!canDelete || submitting}>
                    Supprimer définitivement
                </button>
            </form>
        </main>
    );
}
