import type { Metadata } from "next";
import localFont from "next/font/local";
import { connection } from "next/server";
import { headers } from "next/headers";
import { getSessionCookie } from "better-auth/cookies";
import { getCurrentMember } from "@/lib/members/dal";
import { AccountProvider, type AccountIdentity } from "@/components/members/account-menu";
import type { ReactNode } from "react";
import { JourneyTracker } from "@/components/analytics/JourneyTracker";
import { ActionLight } from "@/components/ui/action-light";
import { ApogeeDesignSystem } from "@/components/site/apogee-design-system";
import { MakeItFlyScrollRestoration } from "@/components/site/make-it-fly-scroll-restoration";
import { SkipLink } from "@/components/site/skip-link";
import { SiteLegalLinksProvider } from "@/components/site/site-legal-links";
import { getSiteLegalLinks } from "@/lib/site-legal-links";
import { mcpEnabled } from "@/lib/mcp/config";
import { McpAvailabilityProvider } from "@/components/site/mcp-connect-link";
import { localOfferPreview } from "@/lib/offer-preview";
import { readActionModel } from "@/lib/action-model";
import "./globals.css";

const inter = localFont({
  src: "./fonts/inter-variable-latin.woff2",
  variable: "--font-inter",
  weight: "100 900",
  display: "swap",
});

const notoMono = localFont({
  preload: false,
  src: "./fonts/noto-sans-mono-latin-variable.woff2",
  variable: "--font-noto-mono",
  weight: "400 500",
  display: "swap",
});

const instrumentSerif = localFont({
  preload: false,
  src: [
    { path: "./fonts/instrument-serif-latin-400-normal.woff2", weight: "400", style: "normal" },
    { path: "./fonts/instrument-serif-latin-400-italic.woff2", weight: "400", style: "italic" },
  ],
  variable: "--font-instrument-serif",
  display: "swap",
});

const dmMono = localFont({
  preload: false,
  src: [
    {
      path: "./fonts/dm-mono-300-latin.woff2",
      weight: "300",
      style: "normal",
    },
    {
      path: "./fonts/dm-mono-400-latin.woff2",
      weight: "400",
      style: "normal",
    },
    {
      path: "./fonts/dm-mono-500-latin.woff2",
      weight: "500",
      style: "normal",
    },
  ],
  variable: "--font-dm-mono",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://www.apogee.community"),
  robots: { index: true, follow: true },
  title: "Apogee",
  description: "Apogee: conhecimento, oportunidades e comunidade para colocar ideias em prática.",
  openGraph: {
    siteName: "Apogee",
    title: "Apogee",
    description: "Comunidade e experiências para tirar ideias do papel.",
    locale: "pt_BR",
    type: "website",
  },
  twitter: {
    card: "summary",
    title: "Apogee",
    description: "Comunidade e experiências para tirar ideias do papel.",
  },
};

export default async function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  // Legal approvals are runtime configuration, absent from the build image.
  await connection();
  // Public visitors never initialize auth or query the members database here.
  const member = getSessionCookie(await headers()) ? await getCurrentMember().catch(() => null) : null;
  const account: AccountIdentity | null = member ? { name: member.name, username: member.username, role: member.role } : null;
  return (
    <html
      lang="pt-BR"
      data-ap-action-model={await readActionModel()}
      className={`${inter.variable} ${instrumentSerif.variable} ${dmMono.variable} ${notoMono.variable} dark h-full antialiased`}
    >
      <head>
        <link id="ap-foundations" rel="stylesheet" href="/design-system/apogee.css" precedence="apogee" />
        <noscript>
          <style>
            {
              "[data-reveal],[data-v2-reveal]{opacity:1!important;transform:none!important}"
            }
          </style>
        </noscript>
      </head>
      <body data-ap-standalone="" className="flex min-h-full flex-col bg-flight-ink font-sans text-flight-white">
        <ActionLight />
        <MakeItFlyScrollRestoration />
        <SkipLink />
        <SiteLegalLinksProvider value={getSiteLegalLinks()}>
          <McpAvailabilityProvider enabled={mcpEnabled()}>
            <AccountProvider account={account}><ApogeeDesignSystem signedIn={account !== null}>{children}</ApogeeDesignSystem></AccountProvider>
          </McpAvailabilityProvider>
        </SiteLegalLinksProvider>
        {!localOfferPreview() && <JourneyTracker />}
      </body>
    </html>
  );
}
