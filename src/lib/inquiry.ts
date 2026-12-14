import type { ProductChoice } from "./product-discovery";

export type InquiryChoice = Pick<ProductChoice, "id" | "title" | "href">;

export function inquiryDetails(choices: InquiryChoice[], origin?: string) {
  const subject = choices.length === 1 ? `MLN product inquiry – ${choices[0].title}` : "MLN product inquiry";
  const body = ["Hello Modern Life Network,", "", "Please confirm current specifications, documentation and availability for:",
    ...choices.map(({ title, href }) => `- ${title} (${origin ? new URL(href, origin).href : href})`), "", "Thank you."].join("\n");
  return { subject, body };
}
