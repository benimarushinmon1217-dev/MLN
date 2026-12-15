import { Container } from "@/components/ui/container";
import { KineticGeometry, type KineticGeometryProps } from "@/components/ui/kinetic-geometry";
import { toTitleCase } from "@/lib/typography";

type PageHeroProps = {
  eyebrow: string;
  title: string;
  description: string;
  className?: string;
  kinetic?: KineticGeometryProps;
};

export function PageHero({ eyebrow, title, description, className, kinetic }: PageHeroProps) {
  const sectionClass = ("page-hero apex-kinetic-section " + (className ?? "")).trim();

  return (
    <section className={sectionClass}>
      {kinetic ? <KineticGeometry {...kinetic} /> : null}
      <Container size="narrow" className="page-hero__inner">
        <p className="section-heading__eyebrow page-hero__eyebrow">{eyebrow}</p>
        <h1 className="page-hero__title">{toTitleCase(title)}</h1>
        <p className="page-hero__description">{description}</p>
      </Container>
    </section>
  );
}