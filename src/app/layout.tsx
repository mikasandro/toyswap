import type { Metadata } from "next";
import { Inter, Nunito } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
});

const nunito = Nunito({
  subsets: ["latin"],
  variable: "--font-nunito",
});

export const metadata: Metadata = {
  title: "TOYSWAP — Échange et don de jouets entre parents",
  description:
    "Marketplace d'économie circulaire pour parents : échangez ou donnez des jouets sans argent entre particuliers. Inscription gratuite.",
  openGraph: {
    title: "TOYSWAP",
    description: "Échangez et donnez des jouets entre parents — zéro euro entre vous.",
    type: "website",
    locale: "fr_FR",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fr">
      <body className={`${inter.variable} ${nunito.variable} font-sans antialiased`}>
        {children}
      </body>
    </html>
  );
}
