import type { Metadata, Viewport } from "next";
import { Gloock, Hanken_Grotesk } from "next/font/google";
import "./globals.css";

const titoli = Gloock({ weight: "400", subsets: ["latin"], variable: "--font-titoli" });
const testo = Hanken_Grotesk({ subsets: ["latin"], variable: "--font-testo" });

export const metadata: Metadata = {
  title: "Spezz’ A Pizza | Pizza al taglio e hamburger a Saluzzo",
  description:
    "Pizza al taglio, pizza da asporto e hamburger a Saluzzo, in via Piave 12. Anche a domicilio. Chiama 0175 291452.",
};

export const viewport: Viewport = { themeColor: "#170302", colorScheme: "dark" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="it" data-scroll-behavior="smooth" className={`${titoli.variable} ${testo.variable}`}>
      <body>{children}</body>
    </html>
  );
}
