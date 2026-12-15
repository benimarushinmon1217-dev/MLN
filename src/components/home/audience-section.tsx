import { ApprovedImage } from "@/components/content/approved-image";
import { ButtonLink } from "@/components/ui/button-link";
import { Container } from "@/components/ui/container";
import { StaticSection } from "@/components/ui/static-section";
import { SectionHeading } from "@/components/ui/section-heading";
import { getPublicContentSource } from "@/lib/content-source";
import { Reveal } from "@/components/ui/reveal";
import { toTitleCase } from "@/lib/typography";

export function AudienceSection() {
  const { audiences } = getPublicContentSource().getHomepage();

  return (
    <StaticSection id="audiences" className="audience-section light-section" kinetic={{ variant: "precision", intensity: "medium", density: "balanced", placement: "right" }}>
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
                {path.image ? <div className="audience-editorial__image">
                  <ApprovedImage
                    alt={path.image.alt}
                    src={path.image.src}
                    width={1200}
                    height={800}
                    loading="lazy"
                    sizes="(max-width: 699px) calc(100vw - 2.5rem), (max-width: 1100px) 45vw, 27vw"
                  />
                </div> : null}
                <div className="audience-editorial__content">
                <p className="audience-editorial__label">
                  <span aria-hidden="true">0{index + 1}</span>
                  {path.audience}
                </p>
                <h3>{toTitleCase(path.title)}</h3>
                <p className="audience-editorial__description">{path.description}</p>
                <ButtonLink href={path.action.href} variant="secondary">
                  {toTitleCase(path.action.label)}
                </ButtonLink>
                </div>
              </article>
            </Reveal>
          ))}
        </div>
      </Container>
    </StaticSection>
  );
}
