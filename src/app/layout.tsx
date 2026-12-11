import type { ReactNode } from "react";
import { Inter, Manrope } from "next/font/google";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { ScrollEffects } from "@/components/ui/scroll-effects";
import { rootMetadata } from "@/lib/metadata";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
  preload: false,
});

const manrope = Manrope({
  subsets: ["latin"],
  variable: "--font-manrope",
  display: "swap",
  preload: false,
});

export const metadata = rootMetadata;

export default function RootLayout({ children }: { children: ReactNode }) {
  const isPreviewDeployment = process.env.VERCEL_ENV === "preview";

  return (
    <html
      className={`${inter.variable} ${manrope.variable}`}
      lang="en"
    >
      <body>
        {isPreviewDeployment ? (
          <aside className="preview-notice" role="note">
            Preview site — MLN is reviewing this version; content and some features are not final.
          </aside>
        ) : null}
        <div className="scroll-progress" aria-hidden="true" />
        <ScrollEffects />
        <a className="skip-link" href="#main-content">
          Skip to content
        </a>
        <div className="header-sentinel" data-header-sentinel aria-hidden="true" />
        <SiteHeader />
        <main id="main-content" tabIndex={-1}>{children}</main>
        <SiteFooter />
      </body>
    </html>
  );
}
