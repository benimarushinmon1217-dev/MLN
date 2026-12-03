import { getPublicContentSource } from "@/lib/content-source";
import { createPageMetadata } from "@/lib/metadata";
import { AudienceSection } from "@/components/home/audience-section";
import { CompanyIntroductionSection } from "@/components/home/company-introduction-section";
import { BulletinSection } from "@/components/home/bulletin-section";
import { FinalCtaSection } from "@/components/home/final-cta-section";
import { HeroSection } from "@/components/home/hero-section";
import { ProductsSection } from "@/components/home/products-section";
import { ServicesSection } from "@/components/home/services-section";

export const revalidate = 60;

export async function generateMetadata() {
  const { hero } = await getPublicContentSource().getHomepage();

  return createPageMetadata({
    title: "Modern Life Network Incorporated | Official Website",
    description: hero.description,
    pathname: "/",
    absoluteTitle: true,
  });
}

export default function Home() {
  return (
    <div className="home-page">
      <HeroSection />
      <AudienceSection />
      <CompanyIntroductionSection />
      <ProductsSection />
      <ServicesSection />
      <BulletinSection />
      <FinalCtaSection />
    </div>
  );
}
