"use client";

import Link from "next/link";
import { Download, Lock, LogOut, Mail, MessageSquareMore, Scale, Trash, UserRound } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useFeedback } from "@/hooks/useFeedback";
import { useIsStandalone } from "@/hooks/useIsStandalone";
import MenuItem from "@/components/ui/MenuItem";
import ProfileHeader from "@/components/profile/ProfileHeader";
import { openInstallPrompt } from "@/components/InstallPrompt";

export default function ProfilePage() {
    const { user, logout } = useAuth();
    const { confirm } = useFeedback();
    const standalone = useIsStandalone();

    const handleLogout = async () => {
        const ok = await confirm({
            title: "Déconnexion",
            message: "Êtes-vous sûr de vouloir vous déconnecter ?",
            confirmLabel: "Se déconnecter",
            destructive: true,
        });
        if (ok) await logout();
    };

    return (
        <main className="page-shell profile-page">
            {user && <ProfileHeader user={user} />}

            <div className="menu-group">
                <MenuItem label="Données personnelles" icon={UserRound} href="/profile/informations" />
                <MenuItem label="Modifier votre mot de passe" icon={Lock} href="/profile/password" />
            </div>

            <div className="menu-group">
                <MenuItem label="CGU, Politique de Confidentialité" icon={MessageSquareMore} href="/profile/cgu" />
                <MenuItem label="Mentions légales" icon={Scale} href="/profile/mentions-legales" />
                <MenuItem label="Nous contacter" icon={Mail} href="/profile/contact" />
                {!standalone && <MenuItem label="Installer l'application" icon={Download} onClick={openInstallPrompt} />}
            </div>

            <div className="stack">
                <MenuItem label="Se déconnecter" icon={LogOut} onClick={handleLogout} danger />
                <Link href="/profile/delete" className="btn btn--danger-ghost">
                    <Trash size={18} aria-hidden="true" />
                    Supprimer le compte
                </Link>
            </div>
        </main>
    );
}
