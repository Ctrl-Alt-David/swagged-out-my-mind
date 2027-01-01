import type { Metadata, Viewport } from "next";
import {
  Archivo_Black,
  DM_Mono,
  Instrument_Serif,
  Space_Grotesk,
} from "next/font/google";
import "./globals.css";
import { Footer } from "@/components/Footer";
import { Marquee } from "@/components/Marquee";
import { Nav } from "@/components/Nav";
import { getCurrentUser } from "@/lib/session";

const display = Archivo_Black({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-display",
  display: "swap",
});

const sans = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const serif = Instrument_Serif({
  subsets: ["latin"],
  weight: "400",
  style: ["normal", "italic"],
  variable: "--font-serif",
  display: "swap",
});

const mono = DM_Mono({
  subsets: ["latin"],
  weight: ["300", "400", "500"],
  variable: "--font-mono",
  display: "swap",
});

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Swagged Out My Mind — a street-level zine",
    template: "%s — Swagged Out My Mind",
  },
  description:
    "A street-level zine for fits, art, sound and culture. Publish your work, save what moves you, skip the gatekeepers.",
  keywords: ["streetwear", "art", "music", "graphic design", "zine", "culture"],
  openGraph: {
    title: "Swagged Out My Mind",
    description: "Wear it. Make it. Post it. A zine for fits, art, sound and culture.",
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: "#0b0b0b",
};

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const user = await getCurrentUser();

  return (
    <html lang="en">
      <body
        className={`${display.variable} ${sans.variable} ${serif.variable} ${mono.variable}`}
      >
        <Nav
          user={
            user
              ? {
                  name: user.name,
                  handle: user.handle,
                  avatar: user.avatar,
                  isAdmin: user.isAdmin,
                }
              : null
          }
        />
        <Marquee />
        <main>{children}</main>
        <Footer />
      </body>
    </html>
  );
}
