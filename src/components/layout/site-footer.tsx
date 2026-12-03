import Link from "next/link";
import { Container } from "@/components/ui/container";
import { getPublicContentSource } from "@/lib/content-source";

export async function SiteFooter() {
  const navigation = await getPublicContentSource().getNavigation();

  return (
    <footer className="site-footer" id="contact">
      <Container>
        <div className="site-footer__main">
          <div className="site-footer__identity">
            <p className="site-footer__company">Modern Life Network Incorporated</p>
            <p className="site-footer__tagline">We make LIFE easier</p>
            <p className="site-footer__placeholder">
              2nd Floor, K Point, Pilahan, Sabang, Lipa City, Batangas, Philippines
            </p>
          </div>
          <nav aria-label="Footer navigation" className="site-footer__navigation">
            {navigation.map((item) => (
              <Link href={item.href} key={item.href}>
                {item.label}
              </Link>
            ))}
          </nav>
        </div>
        <div className="site-footer__bottom">
          <span>Modern Life Network Incorporated</span>
          <span>Public website</span>
        </div>
      </Container>
    </footer>
  );
}
