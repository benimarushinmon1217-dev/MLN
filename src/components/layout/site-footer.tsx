import { showroomHref } from "@/lib/showroom-href";
import Image from "next/image";
import { Container } from "@/components/ui/container";
import { getPublicContentSource } from "@/lib/content-source";

export function SiteFooter() {
  const navigation = getPublicContentSource().getNavigation();

  return (
    <footer id="contact" className="site-footer">
      <Container className="site-footer__inner">
        <div className="site-footer__brand">
          <a href="/" className="site-footer__logo-link">
            <span className="site-footer__logo">
              <Image
                alt=""
                width={512}
                height={527}
                src="/images/mln-mark-transparent.webp"
              />
            </span>
            <p className="site-footer__name">Modern Life Network Incorporated</p>
            <p className="site-footer__tagline">We make LIFE easier</p>
          </a>
          <address className="site-footer__address">
              2nd Floor, K Point, Pilahan, Sabang, Lipa City, Batangas, Philippines
          </address>
        </div>
        <nav className="site-footer__nav" aria-label="Footer navigation">
          {navigation.map((item) => (
            <a href={showroomHref(item.href)} key={item.href} className="site-footer__nav-link">
              {item.label}
            </a>
          ))}
        </nav>
        <div className="site-footer__bottom">
          <span>Modern Life Network Incorporated</span>
          <span>Public website</span>
        </div>
      </Container>
    </footer>
  );
}