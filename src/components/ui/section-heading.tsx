import { toTitleCase } from "@/lib/typography";

type SectionHeadingProps = {
  eyebrow: string;
  title: string;
  description?: string;
  className?: string;
};

export function SectionHeading({
  eyebrow,
  title,
  description,
  className = "",
}: SectionHeadingProps) {
  return (
    <div className={`section-heading ${className}`.trim()}>
      <p className="section-heading__eyebrow">{eyebrow}</p>
      <h2 className="section-heading__title">{toTitleCase(title)}</h2>
      {description ? <p className="section-heading__description">{description}</p> : null}
    </div>
  );
}
