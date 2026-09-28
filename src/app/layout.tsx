import type { Metadata } from "next";
import { IBM_Plex_Mono, Quantico, Ultra } from "next/font/google";
import type { ReactNode } from "react";

import { Toaster } from "@/components/ui/sonner";
import { copy } from "@/lib/copy";
import { siteOrigin } from "@/lib/site-url";

import "./globals.css";

// @next-codemod-ignore Cache Components adoption: this segment temporarily allows blocking.
// Remove this opt-out after verifying the segment passes validation without it.
// See: https://nextjs.org/docs/app/guides/migrating-to-cache-components
export const instant = false;

const quantico = Quantico({
  variable: "--font-quantico",
  subsets: ["latin"],
  weight: ["400", "700"],
});

const ultra = Ultra({
  variable: "--font-display",
  subsets: ["latin"],
  weight: "400",
});

const ibmPlexMono = IBM_Plex_Mono({
  variable: "--font-ibm-plex-mono",
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500"],
});

export const metadata: Metadata = {
  metadataBase: siteOrigin(),
  title: {
    default: copy.appName,
    template: `%s · ${copy.appName}`,
  },
  description: copy.seoDescription,
  applicationName: copy.appName,
  openGraph: {
    type: "website",
    locale: "es_VE",
    siteName: copy.appName,
    title: copy.appName,
    description: copy.seoDescription,
  },
  twitter: {
    card: "summary",
    title: copy.appName,
    description: copy.seoDescription,
  },
  appleWebApp: {
    title: copy.appName,
  },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="es"
      className={`${quantico.variable} ${ultra.variable} ${ibmPlexMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-dvh flex-col bg-backdrop text-foreground">
        {children}
        <Toaster theme="light" position="top-center" />
      </body>
    </html>
  );
}
