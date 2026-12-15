"use client";

import { displayChoices, productSelectionIds, shortlistLimit } from "@/lib/product-discovery";
import { inquiryDetails, type InquiryChoice } from "@/lib/inquiry";
import { channelHref, type VerifiedChannel } from "@/lib/publication";
import { useHydrated, useSelectionParams } from "./browser-state";
import { CopyText } from "./share-actions";

export function CustomerContact({ choices, channels }: { choices: InquiryChoice[]; channels: VerifiedChannel[] }) {
  const ready = useHydrated();
  const params = useSelectionParams();
  const { ids, adjusted } = productSelectionIds(params, new Set(choices.map((choice) => choice.id)), shortlistLimit);
  const selection = displayChoices(choices, ids);
  const inquiry = selection.length ? inquiryDetails(selection, ready ? window.location.origin : undefined) : undefined;

  return <div className="silva-content">
    {adjusted && <p role="status" className="silva-notice">Some inquiry references are unavailable.</p>}
    {inquiry && <section aria-labelledby="inquiry-reference-title">
      <h3 id="inquiry-reference-title">Product Inquiry Reference</h3>
      <ul className="silva-list">{selection.map((choice) => <li key={choice.id}><a href={choice.href}>{choice.title}</a></li>)}</ul>
      <p className="silva-meta">Copy your product summary below, then paste it into your Facebook message to MLN.</p>
      <CopyText text={inquiry.body} label="Copy product summary" />
    </section>}
    {channels.length ? <ul className="silva-list">{channels.map((channel) => {
      const href = channelHref(channel, inquiry);
      const newTab = channel.kind === "social" || channel.kind === "messaging";
      return href && <li key={channel.id}>
        <a href={href} target={newTab ? "_blank" : undefined} rel={newTab ? "noopener noreferrer" : undefined}>
          {channel.label} {newTab ? "(opens in a new tab)" : channel.kind === "email" ? "(opens your email app)" : "(opens your phone app)"}
        </a>
      </li>;
    })}</ul> : <p>Additional phone and email details are pending confirmation.</p>}
  </div>;
}
