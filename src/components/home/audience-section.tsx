import Image from "next/image";
import { ButtonLink } from "@/components/ui/button-link";
import { Container } from "@/components/ui/container";
import { StaticSection } from "@/components/ui/static-section";
import { SectionHeading } from "@/components/ui/section-heading";
import { getPublicContentSource } from "@/lib/content-source";
import { Reveal } from "@/components/ui/reveal";

export function AudienceSection() {
  const { audiences } = getPublicContentSource().getHomepage();

  const audienceImages = [
    { src: "/images/home-audience.webp", alt: "A Filipino family enjoying a comfortable evening at home" },
    { src: "/images/business-audience.webp", alt: "A small business owner welcoming a customer" },
    { src: "/images/facility-audience.webp", alt: "An electrical facilities professional reviewing a work plan" },
  ];

  return (
    <StaticSection id="audiences" className="audience-section light-section">
      <Container>
        <Reveal direction="up">
          <SectionHeading
            description={audiences.description}
            eyebrow={audiences.eyebrow}
            title={audiences.title}
          />
        </Reveal>
        <div className="showroom-audience-grid">
          {audiences.paths.map((path, index) => (
            <Reveal key={path.audience} direction="up" delay={index * 55}>
              <article className="audience-editorial">
                <div className="audience-editorial__image">
                  <Image
                    alt={audienceImages[index].alt}
                    src={audienceImages[index].src}
                    width={1200}
                    height={800}
                    loading="lazy"
                    sizes="(max-width: 699px) calc(100vw - 2.5rem), (max-width: 1100px) 45vw, 27vw"
                  />
                </div>
                <p className="audience-editorial__label">
                  <span aria-hidden="true">0{index + 1}</span>
                  {path.audience}
                </p>
                <h3>{path.title}</h3>
                <p className="audience-editorial__description">{path.description}</p>
                <ButtonLink href={path.action.href} variant="secondary">
                  {path.action.label}
                </ButtonLink>
              </article>
            </Reveal>
          ))}
        </div>
      </Container>
    </StaticSection>
  );
}
