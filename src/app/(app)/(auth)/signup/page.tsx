"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Mail, UserRound } from "lucide-react";
import { signUp } from "@/api/services/auth.service";
import { getErrorMessage, getFieldError } from "@/api/config/api.config";
import { isValidEmail, validatePassword } from "@/utils/validation.utils";
import IconInput from "@/components/ui/IconInput";
import PasswordInput from "@/components/ui/PasswordInput";
import AuthHeader from "@/components/auth/AuthHeader";

type Field = "last_name" | "first_name" | "email" | "password" | "confirm";

export default function SignUpPage() {
    const router = useRouter();
    const [lastName, setLastName] = useState("");
    const [firstName, setFirstName] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [confirm, setConfirm] = useState("");
    const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
    const [message, setMessage] = useState<{ type: "error" | "success"; text: string } | null>(null);
    const [submitting, setSubmitting] = useState(false);

    useEffect(() => {
        if (message?.type !== "success") return;
        const id = window.setTimeout(() => router.replace("/signin"), 2500);
        return () => window.clearTimeout(id);
    }, [message, router]);

    const handleSubmit = async (e: FormEvent) => {
        e.preventDefault();
        setMessage(null);

        const next: Partial<Record<Field, string>> = {};
        if (!lastName.trim()) next.last_name = "Le nom est requis";
        if (!firstName.trim()) next.first_name = "Le prénom est requis";
        if (!email.trim()) next.email = "L'email est requis";
        else if (!isValidEmail(email.trim())) next.email = "Format d'email invalide";
        const passwordError = validatePassword(password);
        if (passwordError) next.password = passwordError;
        if (!confirm) next.confirm = "Veuillez confirmer le mot de passe";
        else if (confirm !== password) next.confirm = "Les mots de passe ne correspondent pas";

        setErrors(next);
        if (Object.keys(next).length > 0) return;

        setSubmitting(true);
        try {
            await signUp({
                email: email.trim(),
                password,
                first_name: firstName.trim(),
                last_name: lastName.trim(),
            });
            setMessage({ type: "success", text: "Compte créé. Vérifie tes emails si demandé, puis connecte-toi." });
        } catch (err) {
            setErrors({
                last_name: getFieldError(err, "last_name"),
                first_name: getFieldError(err, "first_name"),
                email: getFieldError(err, "email"),
                password: getFieldError(err, "password"),
            });
            const hasFieldError = ["last_name", "first_name", "email", "password"].some((f) => getFieldError(err, f));
            if (!hasFieldError) setMessage({ type: "error", text: getErrorMessage(err, "L'inscription a échoué. Réessaie.") });
            setSubmitting(false);
        }
    };

    return (
        <div className="auth-page__container">
            <AuthHeader title="S'inscrire" />

            <form className="auth-form" onSubmit={handleSubmit} noValidate>
                <div className="form-row">
                    <IconInput
                        icon={UserRound}
                        id="last_name"
                        placeholder="Dupont"
                        label="Nom"
                        autoComplete="family-name"
                        maxLength={100}
                        value={lastName}
                        error={errors.last_name}
                        onChange={(e) => setLastName(e.target.value)}
                    />
                    <IconInput
                        icon={UserRound}
                        id="first_name"
                        placeholder="Jean"
                        label="Prénom"
                        autoComplete="given-name"
                        maxLength={100}
                        value={firstName}
                        error={errors.first_name}
                        onChange={(e) => setFirstName(e.target.value)}
                    />
                </div>
                <IconInput
                    icon={Mail}
                    id="email"
                    type="email"
                    placeholder="ton@email.com"
                    label="Email"
                    autoComplete="email"
                    autoCapitalize="none"
                    value={email}
                    error={errors.email}
                    onChange={(e) => setEmail(e.target.value)}
                />
                <PasswordInput
                    id="password"
                    placeholder="••••••••"
                    label="Mot de passe"
                    autoComplete="new-password"
                    value={password}
                    error={errors.password}
                    onChange={(e) => setPassword(e.target.value)}
                />
                <PasswordInput
                    id="confirm"
                    placeholder="••••••••"
                    label="Confirmer le mot de passe"
                    autoComplete="new-password"
                    value={confirm}
                    error={errors.confirm}
                    onChange={(e) => setConfirm(e.target.value)}
                />

                {message && (
                    <p className={message.type === "error" ? "form-error" : "form-success"} role={message.type === "error" ? "alert" : "status"}>
                        {message.text}
                    </p>
                )}

                <button className="btn btn--primary auth-form__submit" type="submit" disabled={submitting}>
                    S&apos;inscrire
                </button>
                <p className="auth-form__legal">
                    En créant un compte, tu acceptes les{" "}
                    <Link href="/legal/cgu" target="_blank">
                        CGU
                    </Link>{" "}
                    et la{" "}
                    <Link href="/legal/confidentialite" target="_blank">
                        politique de confidentialité
                    </Link>
                    .
                </p>
            </form>

            <p className="auth-page__footer">
                Déjà un compte ? <Link href="/signin">Se connecter</Link>
            </p>
        </div>
    );
}
