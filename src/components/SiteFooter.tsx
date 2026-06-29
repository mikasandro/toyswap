import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="border-t border-deep/5 bg-white">
      <div className="mx-auto max-w-6xl px-6 py-12">
        <div className="flex flex-col gap-8 md:flex-row md:items-start md:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-coral text-base">
                🧸
              </span>
              <span className="font-display text-lg font-extrabold text-deep">
                Loopi
              </span>
            </div>
            <p className="mt-3 max-w-xs text-sm leading-relaxed text-deep/60">
              La marketplace d&apos;économie circulaire pour parents qui échangent
              et donnent des jouets — sans argent entre particuliers.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-deep/40">
                Produit
              </p>
              <ul className="mt-3 space-y-2 text-sm text-deep/70">
                <li>
                  <a href="#comment-ca-marche" className="hover:text-deep">
                    Comment ça marche
                  </a>
                </li>
                <li>
                  <a href="#tarifs" className="hover:text-deep">
                    Tarifs
                  </a>
                </li>
              </ul>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-deep/40">
                Légal
              </p>
              <ul className="mt-3 space-y-2 text-sm text-deep/70">
                <li>
                  <span>CGU</span>
                </li>
                <li>
                  <Link href="/privacy" className="hover:text-deep">
                    Confidentialité (RGPD)
                  </Link>
                </li>
                <li>
                  <Link href="/delete-data" className="hover:text-deep">
                    Suppression de données
                  </Link>
                </li>
                <li>
                  <Link href="/delete-account" className="hover:text-deep">
                    Suppression de compte
                  </Link>
                </li>
              </ul>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-deep/40">
                Contact
              </p>
              <ul className="mt-3 space-y-2 text-sm text-deep/70">
                <li>
                  <a href="mailto:contact.loopi13@gmail.com" className="hover:text-deep">
                    contact.loopi13@gmail.com
                  </a>
                </li>
              </ul>
            </div>
          </div>
        </div>

        <p className="mt-10 border-t border-deep/5 pt-6 text-center text-xs text-deep/40">
          © {new Date().getFullYear()} Loopi — Tous droits réservés
        </p>
      </div>
    </footer>
  );
}
