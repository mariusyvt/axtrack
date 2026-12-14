import ContactEmail from "@/components/legal/ContactEmail";

/** Politique de confidentialité (RGPD). */
export default function PrivacyContent() {
    return (
        <>
            <section>
                <h3>1. Responsable du traitement</h3>
                <p>
                    Le responsable du traitement est l&apos;éditeur de l&apos;application, particulier agissant à titre
                    non professionnel. Pour toute question relative à vos données ou pour exercer vos droits, écrivez
                    à{" "}
                    <ContactEmail /> ou utilisez le formulaire de contact de l&apos;application.
                </p>
            </section>

            <section>
                <h3>2. Données collectées</h3>
                <ul>
                    <li>
                        <strong>Données de compte :</strong> adresse e-mail, prénom, nom, mot de passe (chiffré).
                    </li>
                    <li>
                        <strong>Données de profil :</strong> photo, téléphone et date de naissance (facultatifs).
                    </li>
                    <li>
                        <strong>Données d&apos;utilisation :</strong> séances, exercices, séries et historique
                        d&apos;entraînement.
                    </li>
                    <li>
                        <strong>Données techniques :</strong> nécessaires au fonctionnement (session, sécurité).
                    </li>
                </ul>
            </section>

            <section>
                <h3>3. Finalités et bases légales</h3>
                <ul>
                    <li>
                        <strong>Fournir le service</strong> (gestion du compte, suivi des entraînements) — exécution du
                        contrat.
                    </li>
                    <li>
                        <strong>Assurer la sécurité</strong> du service — intérêt légitime.
                    </li>
                    <li>
                        <strong>Respecter nos obligations légales</strong> — obligation légale.
                    </li>
                </ul>
            </section>

            <section>
                <h3>4. Durée de conservation</h3>
                <p>
                    Vos données sont conservées tant que votre compte est actif. La suppression du compte efface
                    immédiatement toutes vos données, sauf obligation légale de conservation.
                </p>
            </section>

            <section>
                <h3>5. Partage des données</h3>
                <p>
                    Vos données ne sont ni vendues ni louées. Elles sont hébergées sur le serveur de l&apos;éditeur, en
                    France. Seuls les sous-traitants suivants interviennent, dans le strict cadre du service :
                </p>
                <ul>
                    <li>
                        <strong>Resend</strong> (États-Unis) : envoi des e-mails (vérification, codes de connexion,
                        réinitialisation du mot de passe). Seuls votre adresse e-mail et le contenu du message sont
                        transmis.
                    </li>
                    <li>
                        <strong>Cloudflare</strong> (États-Unis) : nom de domaine et DNS.
                    </li>
                    <li>
                        <strong>Sentry</strong> (États-Unis), le cas échéant : rapports d&apos;erreurs techniques, sans
                        mot de passe ni contenu d&apos;entraînement.
                    </li>
                </ul>
                <p>
                    Ces transferts hors de l&apos;Union européenne sont encadrés par les clauses contractuelles types de
                    la Commission européenne ou le Data Privacy Framework.
                </p>
            </section>

            <section>
                <h3>6. Cookies et stockage local</h3>
                <p>
                    AxTrack n&apos;utilise ni cookie publicitaire ni outil de mesure d&apos;audience. Seuls des cookies
                    strictement nécessaires (session de connexion, sécurité) et le stockage local de votre appareil
                    (préférences, séance en cours) sont utilisés : ils ne nécessitent pas votre consentement.
                </p>
            </section>

            <section>
                <h3>7. Vos droits</h3>
                <p>Conformément au RGPD, vous disposez des droits suivants :</p>
                <ul>
                    <li>Droit d&apos;accès, de rectification et d&apos;effacement</li>
                    <li>Droit à la limitation et à l&apos;opposition au traitement</li>
                    <li>Droit à la portabilité de vos données</li>
                    <li>Droit de retirer votre consentement à tout moment</li>
                </ul>
                <p>
                    Pour exercer ces droits, écrivez à <ContactEmail />.
                    Vous pouvez également introduire une réclamation auprès de la CNIL (
                    <a href="https://www.cnil.fr" target="_blank" rel="noopener noreferrer">
                        www.cnil.fr
                    </a>
                    ).
                </p>
            </section>

            <section>
                <h3>8. Sécurité</h3>
                <p>
                    Nous mettons en œuvre des mesures techniques et organisationnelles appropriées pour protéger vos
                    données (mots de passe chiffrés, sessions sécurisées par cookies httpOnly, connexions chiffrées
                    HTTPS).
                </p>
            </section>
        </>
    );
}
