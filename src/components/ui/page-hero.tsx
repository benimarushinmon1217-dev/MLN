import { Container } from "@/components/ui/container";

type PageHeroProps = {
  eyebrow: string;
  title: string;
  description: string;
  className?: string;
};

export function PageHero({ eyebrow, title, description, className }: PageHeroProps) {
  return (
    <section className={`page-hero${className ? ` ${className}` : ""}`}>
      <Container size="narrow" className="page-hero__inner">
        <p className="section-heading__eyebrow page-hero__eyebrow">{eyebrow}</p>
        <h1 className="page-hero__title">{title}</h1>
        <p className="page-hero__description">{description}</p>
      </Container>
    </section>
  );
}