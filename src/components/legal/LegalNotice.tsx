import ContactEmail from "@/components/legal/ContactEmail";

/** Mentions légales (LCEN, art. 6). */
export default function LegalNotice() {
    return (
        <>
            <section>
                <h3>Éditeur</h3>
                <p>
                    AxTrack est un projet personnel édité par un particulier, à titre non professionnel et non commercial.
                </p>
                <p>
                    Contact : <ContactEmail />
                </p>
            </section>

            <section>
                <h3>Directeur de la publication</h3>
                <p>L’éditeur du site, joignable à l’adresse ci-dessus.</p>
            </section>

            <section>
                <h3>Hébergement</h3>
                <p>
                    Le site et son API sont auto-hébergés par l’éditeur, sur un serveur situé en France. Le nom de domaine
                    et sa résolution DNS sont gérés par Cloudflare, Inc. (101 Townsend St, San Francisco, CA 94107,
                    États-Unis).
                </p>
            </section>

            <section>
                <h3>Propriété intellectuelle</h3>
                <p>
                    Le nom, le logo, les textes et l’interface d’AxTrack sont protégés. Toute reproduction sans
                    autorisation est interdite. Les contenus enregistrés par les utilisateurs restent leur propriété.
                </p>
            </section>

            <section>
                <h3>Signalement</h3>
                <p>
                    Pour signaler un contenu illicite ou exercer vos droits sur vos données, écrivez à <ContactEmail />.
                </p>
            </section>
        </>
    );
}
