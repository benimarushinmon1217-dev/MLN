import type { ReactNode } from "react";
import localFont from "next/font/local";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { ScrollEffects } from "@/components/ui/scroll-effects";
import { isAtlasPreview } from "@/lib/atlas-content";
import { rootMetadata } from "@/lib/metadata";
import { validateShowroomContent } from "@/lib/content-source";
import "./fonts/fonts.css";
import "./globals.css";
import "./silva.css";

const inter = localFont({
  src: "./fonts/inter-latin.woff2",
  weight: "100 900",
  variable: "--font-inter",
  display: "swap",
  declarations: [{ prop: "font-family", value: "Inter" }],
});
const manrope = localFont({
  src: "./fonts/manrope-latin.woff2",
  weight: "200 800",
  variable: "--font-manrope",
  display: "swap",
  declarations: [{ prop: "font-family", value: "Manrope" }],
});

export const metadata = rootMetadata;

validateShowroomContent();

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${manrope.variable}`} suppressHydrationWarning>
      <head>
        <script id="mln-theme-init" dangerouslySetInnerHTML={{ __html: `(() => {
            let theme = "light";
            try {
              const saved = localStorage.getItem("mln-theme");
              theme = saved === "light" || saved === "dark"
                ? saved
                : window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
            } catch {
              theme = window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
            }
            document.documentElement.dataset.theme = theme;
            try {
              if (localStorage.getItem("mln-motion") === "paused") {
                document.documentElement.dataset.motionPaused = "true";
              }
            } catch { /* Motion preferences are optional. */ }
          })();` }} />
      </head>
      <body>
        {isAtlasPreview() ? (
          <aside className="preview-notice" role="note">
            Private Atlas preview. Draft content is visible in this local session.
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
