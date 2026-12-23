import Image from "next/image";
import Link from "next/link";
import { leadershipMessages } from "@/content/leadership-messages";

export function LeadershipMessages({ variant }: { variant: "about" | "bulletin" }) {
  return (
    <section className={"leadership-messages leadership-messages--" + variant} aria-labelledby="leadership-messages-heading">
      <h2 id="leadership-messages-heading">Messages from Leadership</h2>
      <div className="leadership-messages__list">
        {leadershipMessages.map((message) => (
          <article className="leadership-message" id={variant === "about" ? message.id : undefined} key={message.id}>
            <figure className="leadership-message__poster">
              {variant === "about" ? (
                <a href={message.image} aria-label={"View full-size poster for " + message.name}>
                  <Image src={message.image} alt={"Leadership message poster featuring " + message.name} width={1086} height={1448} sizes="(max-width: 700px) 90vw, 19rem" />
                </a>
              ) : (
                <Image src={message.image} alt="" width={1086} height={1448} sizes="8rem" />
              )}
            </figure>
            <div className="leadership-message__copy">
              <h3>{message.title}</h3>
              <p className="leadership-message__byline">{message.name} · {message.position}</p>
              {variant === "about" ? (
                <div className="leadership-message__text">
                  {message.paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
                </div>
              ) : (
                <>
                  <p>{message.paragraphs[0]}</p>

                </>
              )}
            </div>
            {variant === "bulletin" && (
              <details className="leadership-message__details">
                <summary>Read full message from {message.name}</summary>
                <div className="leadership-message__text">
                  {message.paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
                </div>
                <Link href={"/about/#" + message.id}>View on About Us</Link>
              </details>
            )}
          </article>
        ))}
      </div>
    </section>
  );
}
