import Image from "next/image";
import Link from "next/link";

const navLinks = [
  { href: "#comment-ca-marche", label: "Comment ça marche" },
  { href: "#avantages", label: "Avantages" },
  { href: "#tarifs", label: "Tarifs" },
];

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-50 border-b border-deep/5 bg-cloud/80 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
        <Link href="/" className="flex items-center gap-2">
          <Image
            src="/icon.png"
            alt="Loopi"
            width={40}
            height={40}
            className="rounded-2xl"
            unoptimized
          />
          <span className="font-display text-xl font-extrabold tracking-tight text-deep">
            TOYSWA<span className="text-[#7C3AED]">P</span>
          </span>
        </Link>

        <nav className="hidden items-center gap-8 md:flex">
          {navLinks.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="text-sm font-medium text-deep/70 transition hover:text-deep"
            >
              {link.label}
            </a>
          ))}
        </nav>

        <a
          href="#telecharger"
          className="rounded-2xl bg-coral px-5 py-2.5 text-sm font-semibold text-white shadow-soft transition hover:bg-coral/90"
        >
          Télécharger l&apos;app
        </a>
      </div>
    </header>
  );
}
