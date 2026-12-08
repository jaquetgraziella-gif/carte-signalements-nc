import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import { ServiceBar } from "@/components/ServiceBar";

export const metadata: Metadata = {
  title: "Registre NC · Agressions et vols de véhicules en Nouvelle-Calédonie",
  description:
    "Observatoire cartographique des agressions et des vols de véhicules en Nouvelle-Calédonie : planche interactive, registre des faits, citation géolocalisée et signalement.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="fr">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Bodoni+Moda:ital,opsz,wght@0,6..96,400..900;1,6..96,400..900&family=IBM+Plex+Mono:wght@400;500;600&family=IBM+Plex+Sans:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body
        className="min-h-screen text-ink antialiased"
        style={{
          backgroundColor: "#f2ede3",
          backgroundImage: "url(images/papier.jpg)",
          backgroundSize: "620px",
          backgroundRepeat: "repeat",
        }}
      >
        <ServiceBar />
        <main className="pt-[52px]">{children}</main>
      </body>
    </html>
  );
}
