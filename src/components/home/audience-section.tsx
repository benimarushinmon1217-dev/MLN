import Image from "next/image";
import { ButtonLink } from "@/components/ui/button-link";
import { Container } from "@/components/ui/container";
import { StaticSection } from "@/components/ui/static-section";
import { SectionHeading } from "@/components/ui/section-heading";
import { getPublicContentSource } from "@/lib/content-source";

export async function AudienceSection() {
  const { audiences } = await getPublicContentSource().getHomepage();

  return (
    <StaticSection className="audience-section" id="audiences">
      <Container>
        <SectionHeading
          description={audiences.description}
          eyebrow={audiences.eyebrow}
          title={audiences.title}
        />
        <div className="audience-grid">
          {audiences.paths.map((path, index) => (
            <article className="audience-card" key={path.audience}>
              <div className="audience-card__media">
                <Image
                  alt={
                    [
                      "A Filipino family enjoying a comfortable evening at home",
                      "A small business owner welcoming a customer",
                      "An electrical facilities professional reviewing a work plan",
                    ][index]
                  }
                  className="audience-card__image"
                  height="800"
                  loading="lazy"
                  src={
                    [
                      "/images/home-audience.webp",
                      "/images/business-audience.webp",
                      "/images/facility-audience.webp",
                    ][index]
                  }
                  width="1200"
                />
              </div>
              <p className="audience-card__audience">{path.audience}</p>
              <span aria-hidden="true" className="audience-card__number">
                0{index + 1}
              </span>
              <h3>{path.title}</h3>
              <p className="audience-card__description">{path.description}</p>
              <ButtonLink className="audience-card__action" href={path.action.href} variant="secondary">
                {path.action.label}
              </ButtonLink>
            </article>
          ))}
        </div>
      </Container>
    </StaticSection>
  );
}
