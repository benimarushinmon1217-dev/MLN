import { getPublicContentSource } from "@/lib/content-source";
import { createPageMetadata, getPublicSiteUrl, isPublicIndexDisabled } from "@/lib/metadata";
import { getSiteContentSettings } from "@/lib/atlas-content";
import { JsonLd } from "@/components/content/json-ld";
import { AudienceSection } from "@/components/home/audience-section";
import { CompanyIntroductionSection } from "@/components/home/company-introduction-section";
import { BulletinSection } from "@/components/home/bulletin-section";
import { FinalCtaSection } from "@/components/home/final-cta-section";
import { HeroSection } from "@/components/home/hero-section";
import { HeroVideoDock } from "@/components/home/hero-mini-player";
import { ProductsSection } from "@/components/home/products-section";
import { ServicesSection } from "@/components/home/services-section";
import { PageTransition } from "@/components/layout/page-transition";

export function generateMetadata() {
  const { hero } = getPublicContentSource().getHomepage();

  return createPageMetadata({
    title: `${getSiteContentSettings().siteName} | Official Website`,
    description: hero.description,
    pathname: "/",
    absoluteTitle: true,
  });
}

export default function Home() {
  const { visibility } = getPublicContentSource().getHomepage();
  const siteUrl = getPublicSiteUrl();
  return (
    <>
      {siteUrl && !isPublicIndexDisabled() && !getSiteContentSettings().pageSeo?.["/"]?.noIndex ? <JsonLd value={{
        "@context": "https://schema.org",
        "@graph": [
          { "@type": "Organization", "@id": new URL("#organization", siteUrl).href,
            name: getSiteContentSettings().siteName, url: siteUrl.href,
            logo: new URL("/images/mln-mark-transparent.webp", siteUrl).href },
          { "@type": "WebSite", "@id": new URL("#website", siteUrl).href,
            name: getSiteContentSettings().siteName, url: siteUrl.href,
            publisher: { "@id": new URL("#organization", siteUrl).href } },
        ],
      }} /> : null}
      <PageTransition>
      <div className="home-page">
        <HeroSection />
        {visibility?.audiences !== false ? <AudienceSection /> : null}
        {visibility?.company !== false ? <CompanyIntroductionSection /> : null}
        {visibility?.products !== false ? <ProductsSection /> : null}
        {visibility?.services !== false ? <ServicesSection /> : null}
        {visibility?.bulletin !== false ? <BulletinSection /> : null}
        {visibility?.finalCta !== false ? <FinalCtaSection /> : null}
      </div>
      </PageTransition>
      <HeroVideoDock />
    </>
  );
}
