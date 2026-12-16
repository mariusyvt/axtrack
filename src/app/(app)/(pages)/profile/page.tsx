"use client";

import { Download, LogOut, Mail, MessageSquareMore, Scale, UserRoundCog } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useFeedback } from "@/hooks/useFeedback";
import { useIsStandalone } from "@/hooks/useIsStandalone";
import MenuItem from "@/components/ui/MenuItem";
import Section from "@/components/ui/Section";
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

            <Section title="Compte">
                <div className="menu-group">
                    <MenuItem
                        label="Gestion du compte"
                        description="Informations, email, mot de passe"
                        icon={UserRoundCog}
                        href="/profile/account"
                    />
                </div>
            </Section>

            <Section title="Aide">
                <div className="menu-group">
                    <MenuItem label="Nous contacter" icon={Mail} href="/profile/contact" />
                    {!standalone && <MenuItem label="Installer l'application" icon={Download} onClick={openInstallPrompt} />}
                </div>
            </Section>

            <Section title="Légal">
                <div className="menu-group">
                    <MenuItem label="CGU, Politique de Confidentialité" icon={MessageSquareMore} href="/profile/cgu" />
                    <MenuItem label="Mentions légales" icon={Scale} href="/profile/mentions-legales" />
                </div>
            </Section>

            <MenuItem label="Se déconnecter" icon={LogOut} onClick={handleLogout} danger />
        </main>
    );
}
