import type { ReactNode } from "react";
import { Inter, Manrope } from "next/font/google";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { rootMetadata } from "@/lib/metadata";
import "./globals.css";
import "./frosted-ui.css";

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
      data-scroll-behavior="smooth"
      lang="en"
    >
      <body>
        <noscript>
          <style>{`.section { opacity: 1 !important; transform: none !important; }`}</style>
        </noscript>
        {isPreviewDeployment ? (
          <aside className="preview-notice" role="note">
            Preview site — MLN is reviewing this version; content and some features are not final.
          </aside>
        ) : null}
        <a className="skip-link" href="#main-content">
          Skip to content
        </a>
        <SiteHeader />
        <main id="main-content">{children}</main>
        <SiteFooter />
      </body>
    </html>
  );
}
