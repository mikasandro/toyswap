import type { Metadata } from "next";
import Link from "next/link";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";

export const metadata: Metadata = {
  title: "Politique de confidentialité — Loopi",
  description:
    "Comment Loopi collecte, utilise et protège vos données personnelles (RGPD).",
};

const sections = [
  {
    title: "1. Responsable du traitement",
    body: `Loopi (« nous ») est responsable du traitement des données personnelles collectées via l'application mobile et le site https://loopi.vercel.app.

Contact : contact.loopi13@gmail.com`,
  },
  {
    title: "2. Données collectées",
    body: `Selon votre utilisation, nous pouvons traiter :
• Identité et compte : email, nom affiché, ville, photo de profil
• Annonces : photos de jouets, description, catégorie, tranche d'âge
• Localisation : ville et coordonnées approximatives (avec votre accord) pour afficher les distances
• Échanges : historique, statuts, numéros de suivi colis
• Paiements : identifiants Stripe pour les frais de service et l'abonnement Illimité (aucun paiement entre particuliers pour les jouets)
• Technique : jeton de notification push, logs de connexion, identifiants d'appareil`,
  },
  {
    title: "3. Finalités",
    body: `Vos données servent à :
• Créer et gérer votre compte parent
• Publier des annonces et mettre en relation des familles
• Modérer les contenus (texte et photos) via un service d'IA
• Assurer le suivi des échanges et envoyer des rappels (notifications)
• Facturer les frais de service Stripe le cas échéant
• Améliorer la sécurité et le fonctionnement du service`,
  },
  {
    title: "4. Bases légales (RGPD)",
    body: `• Exécution du contrat : compte, annonces, échanges
• Consentement : géolocalisation, notifications push, cookies non essentiels le cas échéant
• Intérêt légitime : sécurité, modération, lutte contre la fraude
• Obligation légale : conservation de certaines données comptables liées aux paiements Stripe`,
  },
  {
    title: "5. Destinataires et sous-traitants",
    body: `Vos données peuvent être traitées par :
• Supabase (hébergement base de données et authentification — UE / conformité DPA)
• Vercel (hébergement API Next.js)
• Stripe (paiements)
• OpenAI (modération automatique des annonces — contenu transmis pour analyse)
• Expo / Google (notifications push sur Android)

Ces prestataires n'utilisent vos données que pour fournir leurs services à Loopi.`,
  },
  {
    title: "6. Durée de conservation",
    body: `• Compte actif : tant que votre compte existe
• Après suppression du compte : suppression ou anonymisation sous 30 jours, sauf obligation légale contraire
• Données de facturation Stripe : selon les obligations comptables (generally 10 ans)`,
  },
  {
    title: "7. Vos droits",
    body: `Conformément au RGPD, vous disposez des droits d'accès, de rectification, d'effacement, de limitation, d'opposition et de portabilité.

Pour les exercer : contact.loopi13@gmail.com

Vous pouvez aussi introduire une réclamation auprès de la CNIL (www.cnil.fr).`,
  },
  {
    title: "8. Sécurité",
    body: `Nous mettons en œuvre des mesures techniques et organisationnelles : chiffrement HTTPS, authentification sécurisée, règles d'accès (RLS) sur la base de données, modération des contenus.`,
  },
  {
    title: "9. Mineurs",
    body: `Loopi s'adresse aux parents et tuteurs légaux. L'application n'est pas destinée à être utilisée directement par des enfants de moins de 15 ans sans supervision d'un adulte responsable.`,
  },
  {
    title: "10. Modifications",
    body: `Cette politique peut être mise à jour. La date de dernière mise à jour est indiquée ci-dessous. En cas de changement important, nous vous en informerons via l'application ou par email.`,
  },
];

export default function PrivacyPage() {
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
            Politique de confidentialité
          </h1>
          <p className="mt-3 text-sm text-deep/50">
            Dernière mise à jour : 29 mai 2026 · Conformité RGPD
          </p>

          <p className="mt-8 text-base leading-relaxed text-deep/70">
            Loopi respecte votre vie privée. Cette page explique quelles
            données nous collectons, pourquoi, et comment vous pouvez les
            contrôler.
          </p>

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
        </div>
      </main>

      <SiteFooter />
    </>
  );
}
