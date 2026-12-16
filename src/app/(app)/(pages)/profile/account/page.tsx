"use client";

import Link from "next/link";
import { Lock, Mail, Trash, UserRound } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import MenuItem from "@/components/ui/MenuItem";
import PageHeader from "@/components/ui/PageHeader";

export default function AccountPage() {
    const { user } = useAuth();

    return (
        <main className="page-shell profile-page">
            <PageHeader title="Gestion du compte" backHref="/profile" />

            <div className="menu-group">
                <MenuItem label="Informations personnelles" description="Nom, prénom, date de naissance" icon={UserRound} href="/profile/informations" />
                <MenuItem label="Adresse email" description={user?.email} icon={Mail} href="/profile/email" />
                <MenuItem label="Mot de passe" icon={Lock} href="/profile/password" />
            </div>

            <Link href="/profile/delete" className="btn btn--danger-ghost">
                <Trash size={18} aria-hidden="true" />
                Supprimer le compte
            </Link>
        </main>
    );
}
