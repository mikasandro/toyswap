import type { Metadata } from "next";
import Link from "next/link";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";

export const metadata: Metadata = {
  title: "Suppression de données — Loopi",
  description:
    "Comment demander la suppression de certaines données Loopi sans supprimer votre compte.",
};

const CONTACT_EMAIL = "contact.loopi13@gmail.com";

const sections = [
  {
    title: "1. Application concernée",
    body: `Cette page s'applique à l'application Loopi (com.toyswap.app), éditée par Loopi.

Contact : ${CONTACT_EMAIL}`,
  },
  {
    title: "2. Supprimer des données dans l'application (sans fermer le compte)",
    body: `Depuis l'application Loopi, vous pouvez supprimer vous-même :
• Vos annonces : Profil → Mes annonces → supprimer une annonce
• Votre photo de profil : Profil → modifier le profil
• Vos adresses enregistrées : Profil → Adresses → supprimer une adresse

Ces actions suppriment immédiatement les données concernées de votre compte actif.`,
  },
  {
    title: "3. Demander la suppression d'autres données par e-mail",
    body: `Pour toute autre demande (messages, historique, localisation, notifications, etc.), écrivez à ${CONTACT_EMAIL} depuis l'adresse e-mail de votre compte Loopi.

Objet recommandé : « Suppression de données Loopi »

Précisez :
• Les types de données à supprimer
• Si vous souhaitez conserver votre compte actif

Nous confirmons la prise en charge sous 7 jours ouvrés. Suppression ou anonymisation sous 30 jours maximum, sauf obligation légale contraire.`,
  },
  {
    title: "4. Données supprimées sur demande",
    body: `Selon votre demande, nous pouvons supprimer ou anonymiser notamment :
• Photos et textes d'annonces
• Messages d'échange
• Photo ou informations de profil
• Adresses de livraison
• Préférences de géolocalisation et jetons push
• Alertes et historiques associés au compte`,
  },
  {
    title: "5. Données conservées",
    body: `Certaines données peuvent être conservées :
• Transactions Stripe / facturation (jusqu'à 10 ans, obligation comptable)
• Logs techniques anonymisés pour la sécurité (durée limitée)
• Données nécessaires à un échange en cours jusqu'à sa clôture

Pour supprimer l'intégralité du compte, consultez la page dédiée ci-dessous.`,
  },
];

export default function DeleteDataPage() {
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
            Suppression de données Loopi
          </h1>
          <p className="mt-3 text-sm text-deep/50">
            Dernière mise à jour : 20 juin 2026
          </p>

          <p className="mt-8 text-base leading-relaxed text-deep/70">
            Vous pouvez demander la suppression d&apos;une partie de vos données
            personnelles tout en conservant votre compte Loopi.
          </p>

          <div className="mt-8 rounded-2xl border border-deep/10 bg-white p-6 shadow-sm">
            <h2 className="font-display text-lg font-bold text-deep">
              Demande par e-mail
            </h2>
            <p className="mt-2 text-base text-deep/70">
              Écrivez à{" "}
              <a
                href={`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent("Suppression de données Loopi")}`}
                className="font-medium text-coral hover:text-coral/80"
              >
                {CONTACT_EMAIL}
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

          <p className="mt-12 space-y-2 text-sm text-deep/50">
            <Link href="/delete-account" className="block text-coral hover:text-coral/80">
              Supprimer mon compte entier
            </Link>
            <Link href="/privacy" className="block text-coral hover:text-coral/80">
              Politique de confidentialité
            </Link>
          </p>
        </div>
      </main>

      <SiteFooter />
    </>
  );
}
