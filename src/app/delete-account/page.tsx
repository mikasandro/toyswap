import type { Metadata } from "next";
import Link from "next/link";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";

export const metadata: Metadata = {
  title: "Suppression de compte — Loopi",
  description:
    "Comment demander la suppression de votre compte Loopi et des données associées.",
};

const DELETE_EMAIL = "contact.loopi13@gmail.com";

const sections = [
  {
    title: "1. Application concernée",
    body: `Cette page s'applique au compte Loopi (application mobile Loopi, éditeur Loopi / com.toyswap.app).

Pour toute question : ${DELETE_EMAIL}`,
  },
  {
    title: "2. Comment demander la suppression",
    body: `Envoyez un e-mail à ${DELETE_EMAIL} depuis l'adresse associée à votre compte Loopi.

Objet recommandé : « Suppression de compte Loopi »

Indiquez dans le message :
• L'adresse e-mail de votre compte Loopi
• Votre demande explicite de suppression du compte et des données associées

Nous vous confirmons la prise en charge sous 7 jours ouvrés. La suppression effective intervient sous 30 jours maximum, sauf obligation légale contraire.`,
  },
  {
    title: "3. Données supprimées",
    body: `Lors de la suppression de votre compte, nous supprimons ou anonymisons notamment :
• Profil (nom affiché, photo, bio, ville)
• Compte d'authentification (e-mail, identifiants de connexion)
• Annonces publiées et photos associées
• Messages d'échange et historique des conversations
• Adresses de livraison enregistrées
• Alertes, préférences et jetons de notification push
• Données de parrainage et points associés au compte`,
  },
  {
    title: "4. Données conservées",
    body: `Certaines données peuvent être conservées pour respecter nos obligations légales :
• Données de facturation et transactions Stripe (conservation comptable : jusqu'à 10 ans)
• Logs techniques anonymisés ou agrégés à des fins de sécurité (durée limitée)
• Signalements de modération déjà traités, anonymisés lorsque possible

Ces données ne sont plus liées à un compte actif identifiable.`,
  },
  {
    title: "5. Échanges en cours",
    body: `Si un échange est en cours au moment de la demande, nous vous contacterons pour le clôturer ou l'annuler avant suppression définitive, afin de respecter les autres utilisateurs.`,
  },
  {
    title: "6. Autres droits RGPD",
    body: `Pour l'accès, la rectification ou la portabilité de vos données sans supprimer votre compte, consultez notre politique de confidentialité ou écrivez à ${DELETE_EMAIL}.`,
  },
];

export default function DeleteAccountPage() {
  return (
    <>
      <SiteHeader />

      <main className="bg-cloud">
        <div className="mx-auto max-w-3xl px-6 py-16">
          <Link
            href="/"
            className="text-sm font-medium text-coral hover:text-coral/80"
          >
            ← Retour à l&apos;accueil
          </Link>

          <h1 className="mt-6 font-display text-4xl font-extrabold text-deep">
            Suppression de compte Loopi
          </h1>
          <p className="mt-3 text-sm text-deep/50">
            Dernière mise à jour : 20 juin 2026
          </p>

          <p className="mt-8 text-base leading-relaxed text-deep/70">
            Vous pouvez demander à tout moment la suppression de votre compte
            Loopi et des données personnelles qui y sont associées.
          </p>

          <div className="mt-8 rounded-2xl border border-deep/10 bg-white p-6 shadow-sm">
            <h2 className="font-display text-lg font-bold text-deep">
              Demande rapide
            </h2>
            <p className="mt-2 text-base text-deep/70">
              Écrivez à{" "}
              <a
                href={`mailto:${DELETE_EMAIL}?subject=${encodeURIComponent("Suppression de compte Loopi")}`}
                className="font-medium text-coral hover:text-coral/80"
              >
                {DELETE_EMAIL}
              </a>{" "}
              depuis l&apos;adresse e-mail de votre compte.
            </p>
          </div>

          <div className="mt-12 space-y-10">
            {sections.map((section) => (
              <section key={section.title}>
                <h2 className="font-display text-xl font-bold text-deep">
                  {section.title}
                </h2>
                <p className="mt-3 whitespace-pre-line text-base leading-relaxed text-deep/70">
                  {section.body}
                </p>
              </section>
            ))}
          </div>

          <p className="mt-12 text-sm text-deep/50">
            <Link href="/privacy" className="text-coral hover:text-coral/80">
              Politique de confidentialité
            </Link>
          </p>
        </div>
      </main>

      <SiteFooter />
    </>
  );
}
