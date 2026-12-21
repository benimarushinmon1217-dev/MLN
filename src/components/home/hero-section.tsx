import Link from "next/link";
import { ButtonLink } from "@/components/ui/button-link";
import { Container } from "@/components/ui/container";
import { StaticSection } from "@/components/ui/static-section";
import { getPublicContentSource } from "@/lib/content-source";
import { resolveHeroPackshotAssets } from "@/lib/optional-owner-assets";
import { HeroVideoDock } from "./hero-mini-player";
import { HeroProductShowcase } from "./hero-product-showcase";
import { toTitleCase } from "@/lib/typography";

export function HeroSection() {
  const { hero, visibility } = getPublicContentSource().getHomepage();
  const { cartonReferenceSrc, windowUnitSrc } = resolveHeroPackshotAssets();

  return (
    <StaticSection id="home" className="hero-section">
      <svg className="hero-section__circuit" viewBox="0 0 1000 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <path className="hero-section__circuit-trace" pathLength="1" d="M1000 120H710c-95 0-172 77-172 172v70c0 56-45 101-101 101H100" />
        <path className="hero-section__circuit-trace hero-section__circuit-trace--secondary" pathLength="1" d="M1000 178H752c-62 0-112 50-112 112v70c0 87-70 157-157 157H100" />
        <path className="hero-section__circuit-trace hero-section__circuit-trace--tertiary" pathLength="1" d="M1000 762H804c-96 0-174-78-174-174v-38c0-62-50-112-112-112H390" />
        <circle cx="100" cy="463" r="5" />
        <circle cx="1000" cy="120" r="5" />
      </svg>
      <Container className="hero-section__grid">
        <div className="hero-section__copy">
          <p className="section-heading__eyebrow hero-section__eyebrow">{hero.eyebrow}</p>
          {hero.tagline ? <p className="hero-section__tagline">{hero.tagline}</p> : null}
          <h1 className="hero-section__title">
            <span className="hero-section__title-lead">{hero.title}</span>
            {hero.titleAccent ? (
              <>
                {" "}
                <span className="hero-section__title-accent">{hero.titleAccent}</span>
              </>
            ) : null}
          </h1>
          <p className="hero-section__description">{hero.description}</p>
          {hero.note ? (
            <p className="hero-section__note">
              <span className="hero-section__note-dot" aria-hidden="true" />
              {hero.note}
            </p>
          ) : null}
          <div className="hero-section__actions">
            <ButtonLink href={hero.actions[0].href} size="large">{toTitleCase(hero.actions[0].label)}</ButtonLink>
            <ButtonLink href={hero.actions[1].href} variant="secondary" size="large">{toTitleCase(hero.actions[1].label)}</ButtonLink>
          </div>
          <Link href="/calculator/" className="hero-calculator-link" prefetch={false}>
            <span className="hero-calculator-link__copy">
              <span className="hero-calculator-link__eyebrow">Electricity calculator</span>
              <strong>Wondering where your electricity goes?</strong>
              <span>Estimate your monthly usage with MLN.</span>
            </span>
            <span className="hero-calculator-link__arrow" aria-hidden="true">↗</span>
          </Link>
          <HeroVideoDock />
        </div>
        <div className="hero-section__visual">
          <HeroProductShowcase
            image={hero.image}
            cartonReferenceSrc={cartonReferenceSrc}
            windowUnitSrc={windowUnitSrc}
          />
        </div>
      </Container>
      <Container className="hero-section__signature">
        <span>Electrical power management · Philippines</span>
        {visibility?.audiences !== false ? <a href="#audiences">Continue exploring <span aria-hidden="true">↓</span></a> : null}
      </Container>
    </StaticSection>
  );
}
