import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { formatPriceEur, SUBSCRIPTION_PRICE_EUR } from "@/lib/pricing";

const features = [
  {
    emoji: "💸",
    title: "Zéro euro entre parents",
    description:
      "Pas de prix, pas de négociation. Vous échangez ou donnez des jouets — l'argent ne circule jamais entre particuliers.",
    accent: "bg-coral/10 text-coral",
  },
  {
    emoji: "🌱",
    title: "Économie circulaire",
    description:
      "Donnez une seconde vie aux jouets, réduisez le gaspillage et enseignez le partage à vos enfants.",
    accent: "bg-eco/30 text-deep",
  },
  {
    emoji: "🤝",
    title: "Communauté de confiance",
    description:
      "Profils vérifiés, validation mutuelle, suivi colis sous 72 h et modération IA pour des échanges sereins.",
    accent: "bg-mint/20 text-deep",
  },
  {
    emoji: "🏆",
    title: "Points & classement",
    description:
      "Gagnez des points à chaque annonce et échange réussi. Grimpez au leaderboard et débloquez des badges.",
    accent: "bg-sunshine/30 text-deep",
  },
];

const steps = [
  {
    step: "1",
    title: "Inscrivez-vous gratuitement",
    description: "Créez votre profil parent, parcourez le catalogue et publiez vos jouets.",
  },
  {
    step: "2",
    title: "Trouvez le jouet idéal",
    description: "Filtrez par catégorie, âge, état et distance pour trouver la perle rare.",
  },
  {
    step: "3",
    title: "Échangez en toute confiance",
    description: "Abonnés : demandez un échange, validez mutuellement, suivez l'envoi sous 72 h.",
  },
  {
    step: "4",
    title: "Gagnez des points",
    description: "+300 pts à la publication, +100 pts à l'échange ou don terminé. Parrainez vos proches !",
  },
];

export default function Home() {
  return (
    <>
      <SiteHeader />

      <main>
        {/* Hero */}
        <section className="relative overflow-hidden bg-cloud">
          <div className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 rounded-full bg-mint/20 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-32 -left-24 h-80 w-80 rounded-full bg-coral/10 blur-3xl" />

          <div className="relative mx-auto grid max-w-6xl gap-12 px-6 py-20 lg:grid-cols-2 lg:items-center lg:py-28">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full bg-eco/40 px-4 py-1.5 text-sm font-medium text-deep">
                <span>🌍</span> Économie circulaire · France
              </span>

              <h1 className="mt-6 font-display text-4xl font-extrabold leading-tight tracking-tight text-deep sm:text-5xl lg:text-6xl">
                Échangez et donnez des jouets entre{" "}
                <span className="text-coral">parents</span>
              </h1>

              <p className="mt-6 max-w-lg text-lg leading-relaxed text-deep/70">
                Loopi est la marketplace mobile où les familles échangent ou
                donnent des jouets —{" "}
                <strong className="font-semibold text-deep">
                  sans aucune transaction financière
                </strong>{" "}
                entre particuliers.
              </p>

              <div className="mt-8 flex flex-wrap gap-4">
                <a
                  href="#telecharger"
                  className="rounded-2xl bg-coral px-7 py-3.5 text-base font-semibold text-white shadow-soft transition hover:bg-coral/90"
                >
                  Télécharger l&apos;app
                </a>
                <a
                  href="#comment-ca-marche"
                  className="rounded-2xl border border-deep/10 bg-white px-7 py-3.5 text-base font-semibold text-deep transition hover:border-mint hover:bg-mint/5"
                >
                  Découvrir
                </a>
              </div>

              <div className="mt-10 flex flex-wrap gap-6 text-sm text-deep/60">
                <span className="flex items-center gap-2">
                  <span className="text-eco">✓</span> Inscription gratuite
                </span>
                <span className="flex items-center gap-2">
                  <span className="text-eco">✓</span> Publication gratuite
                </span>
                <span className="flex items-center gap-2">
                  <span className="text-eco">✓</span> iOS & Android
                </span>
              </div>
            </div>

            <div className="relative mx-auto w-full max-w-md lg:max-w-none">
              <div className="rounded-4xl border border-deep/5 bg-white p-6 shadow-soft">
                <div className="rounded-3xl bg-gradient-to-br from-mint/30 via-cloud to-coral/20 p-8">
                  <div className="grid grid-cols-2 gap-4">
                    {[
                      { emoji: "🧩", name: "Puzzle 100 pcs", tag: "Échange" },
                      { emoji: "🚗", name: "Voiture RC", tag: "Don" },
                      { emoji: "🎲", name: "Jeu de société", tag: "Échange" },
                      { emoji: "🧸", name: "Peluche", tag: "Don" },
                    ].map((toy) => (
                      <div
                        key={toy.name}
                        className="rounded-2xl bg-white/90 p-4 shadow-card backdrop-blur"
                      >
                        <div className="text-3xl">{toy.emoji}</div>
                        <p className="mt-2 text-sm font-semibold text-deep">
                          {toy.name}
                        </p>
                        <span className="mt-1 inline-block rounded-full bg-mint/20 px-2 py-0.5 text-xs font-medium text-deep/70">
                          {toy.tag}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="mt-6 flex items-center justify-between rounded-2xl bg-white/80 px-4 py-3">
                    <div>
                      <p className="text-xs text-deep/50">Vos points</p>
                      <p className="font-display text-2xl font-extrabold text-coral">
                        1 240 pts
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-xs text-deep/50">Classement</p>
                      <p className="font-display text-2xl font-extrabold text-mint">
                        #12
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Features */}
        <section id="avantages" className="bg-white py-20">
          <div className="mx-auto max-w-6xl px-6">
            <div className="mx-auto max-w-2xl text-center">
              <h2 className="font-display text-3xl font-extrabold text-deep sm:text-4xl">
                Pourquoi les parents choisissent Loopi
              </h2>
              <p className="mt-4 text-deep/60">
                Fini Leboncoin et les groupes Facebook chaotiques. Une app pensée
                pour les familles, l&apos;éco-responsabilité et la confiance.
              </p>
            </div>

            <div className="mt-14 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {features.map((feature) => (
                <article
                  key={feature.title}
                  className="rounded-3xl border border-deep/5 bg-cloud p-6 transition hover:shadow-card"
                >
                  <span
                    className={`inline-flex h-12 w-12 items-center justify-center rounded-2xl text-2xl ${feature.accent}`}
                  >
                    {feature.emoji}
                  </span>
                  <h3 className="mt-4 font-display text-lg font-bold text-deep">
                    {feature.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-deep/60">
                    {feature.description}
                  </p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* How it works */}
        <section id="comment-ca-marche" className="bg-cloud py-20">
          <div className="mx-auto max-w-6xl px-6">
            <div className="mx-auto max-w-2xl text-center">
              <h2 className="font-display text-3xl font-extrabold text-deep sm:text-4xl">
                Comment ça marche ?
              </h2>
              <p className="mt-4 text-deep/60">
                De l&apos;inscription à l&apos;échange réussi en quelques étapes
                simples.
              </p>
            </div>

            <div className="mt-14 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {steps.map((item) => (
                <div
                  key={item.step}
                  className="relative rounded-3xl bg-white p-6 shadow-card"
                >
                  <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-coral font-display text-lg font-extrabold text-white">
                    {item.step}
                  </span>
                  <h3 className="mt-4 font-display text-lg font-bold text-deep">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-deep/60">
                    {item.description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Pricing */}
        <section id="tarifs" className="bg-white py-20">
          <div className="mx-auto max-w-6xl px-6">
            <div className="mx-auto max-w-2xl text-center">
              <h2 className="font-display text-3xl font-extrabold text-deep sm:text-4xl">
                Simple et transparent
              </h2>
              <p className="mt-4 text-deep/60">
                Consultez et publiez gratuitement. 3 échanges/mois offerts, ou passez à
                Loopi Illimité pour des échanges sans limite.
              </p>
            </div>

            <div className="mx-auto mt-14 grid max-w-4xl gap-6 md:grid-cols-2">
              <div className="rounded-3xl border border-deep/10 bg-cloud p-8">
                <p className="text-sm font-semibold uppercase tracking-wider text-deep/50">
                  Loopi Gratuit
                </p>
                <p className="mt-2 font-display text-4xl font-extrabold text-deep">
                  0 €
                </p>
                <p className="mt-1 text-sm text-deep/60">3 échanges/mois · frais 0,50 €/envoi</p>
                <ul className="mt-8 space-y-3 text-sm text-deep/70">
                  <li className="flex gap-2">
                    <span className="text-eco">✓</span> Inscription & profil
                  </li>
                  <li className="flex gap-2">
                    <span className="text-eco">✓</span> Parcourir le catalogue
                  </li>
                  <li className="flex gap-2">
                    <span className="text-eco">✓</span> Publier des annonces
                  </li>
                  <li className="flex gap-2">
                    <span className="text-eco">✓</span> 3 échanges gratuits/mois
                  </li>
                </ul>
              </div>

              <div className="relative rounded-3xl border-2 border-coral bg-white p-8 shadow-soft">
                <span className="absolute -top-3 right-6 rounded-full bg-coral px-3 py-1 text-xs font-semibold text-white">
                  Populaire
                </span>
                <p className="text-sm font-semibold uppercase tracking-wider text-coral">
                  Loopi Plus
                </p>
                <p className="mt-2 font-display text-4xl font-extrabold text-deep">
                  {formatPriceEur(SUBSCRIPTION_PRICE_EUR)}
                  <span className="text-lg font-semibold text-deep/50">/mois</span>
                </p>
                <p className="mt-1 text-sm text-deep/60">
                  5 échanges par mois · 5 swipes Match par jour
                </p>
                <ul className="mt-8 space-y-3 text-sm text-deep/70">
                  <li className="flex gap-2">
                    <span className="text-eco">✓</span> Tout le plan gratuit
                  </li>
                  <li className="flex gap-2">
                    <span className="text-eco">✓</span> 5 demandes de don par mois
                  </li>
                  <li className="flex gap-2">
                    <span className="text-eco">✓</span> 5 swipes Match par jour
                  </li>
                  <li className="flex gap-2">
                    <span className="text-eco">✓</span> Chat intégré & suivi colis
                  </li>
                  <li className="flex gap-2">
                    <span className="text-eco">✓</span> Frais de service offerts (0 €)
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* CTA Download */}
        <section id="telecharger" className="bg-deep py-20">
          <div className="mx-auto max-w-6xl px-6 text-center">
            <h2 className="font-display text-3xl font-extrabold text-white sm:text-4xl">
              Prêt à vider le grenier ?
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-white/70">
              Téléchargez Loopi sur iOS ou Android. Rejoignez des milliers de
              parents qui font circuler les jouets.
            </p>

            <div className="mt-10 flex flex-wrap items-center justify-center gap-4">
              <a
                href="#"
                className="inline-flex items-center gap-3 rounded-2xl bg-white px-6 py-3.5 font-semibold text-deep transition hover:bg-cloud"
              >
                <span className="text-2xl">🍎</span>
                App Store
              </a>
              <a
                href="#"
                className="inline-flex items-center gap-3 rounded-2xl bg-white px-6 py-3.5 font-semibold text-deep transition hover:bg-cloud"
              >
                <span className="text-2xl">▶️</span>
                Google Play
              </a>
            </div>

            <p className="mt-6 text-sm text-white/40">
              PWA disponible · builds App Store & Play Store à venir
            </p>
          </div>
        </section>
      </main>

      <SiteFooter />
    </>
  );
}
