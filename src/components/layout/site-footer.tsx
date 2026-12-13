import Image from "next/image";
import Link from "next/link";
import { Container } from "@/components/ui/container";
import { KineticGeometry } from "@/components/ui/kinetic-geometry";
import { getPublicContentSource } from "@/lib/content-source";
import { getSiteContentSettings } from "@/lib/atlas-content";
import { SiteNavigationLinks } from "./site-navigation-links";

export function SiteFooter() {
  const source = getPublicContentSource();
  const navigation = source.getNavigation();
  const tagline = source.getAboutPage().tagline;
  const fields = source.getContactPage().information.fields;
  const office = fields.find((field) => field.id === "office-address") ?? fields.find((field) => field.label === "Office address");
  const { siteName } = getSiteContentSettings();

  return (
    <footer id="contact" className="site-footer apex-kinetic-section">
      <KineticGeometry variant="constellation" intensity="low" density="sparse" placement="right" />
      <Container className="site-footer__inner">
        <div className="site-footer__brand">
          <Link href="/" className="site-footer__logo-link" transitionTypes={["nav-back"]}>
            <span className="site-footer__logo">
              <Image
                alt=""
                width={160}
                height={164}
                src="/images/mln-mark-compact.webp"
              />
            </span>
            <p className="site-footer__name">{siteName}</p>
            {tagline ? <p className="site-footer__tagline">{tagline}</p> : null}
          </Link>
          {office ? <address className="site-footer__address">{office.value}</address> : null}
        </div>
        <nav aria-label="Footer navigation">
          <SiteNavigationLinks
            className="site-footer__nav"
            items={[...navigation, { label: "Resources", href: "/resources/" }, { label: "Search", href: "/search/" }]}
            linkClassName="site-footer__nav-link"
          />
        </nav>
        <div className="site-footer__bottom">
          <span>{siteName}</span>
          <span>Public website</span>
        </div>
      </Container>
    </footer>
  );
}
