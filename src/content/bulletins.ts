import type { BulletinEntry } from "@/types/content";

export const bulletins: BulletinEntry[] = [
  {
    title: "SAMPLE: Public announcement placeholder",
    slug: "sample-public-announcement",
    category: "Announcement",
    publicationDate: "SAMPLE DATE",
    shortDescription: "Demo content only. Replace with a public announcement approved by MLN.",
    image: null,
    featured: true,
    isDemo: true,
    cta: { label: "Read sample entry", href: "/bulletin/sample-public-announcement" },
  },
  {
    title: "SAMPLE: Public event placeholder",
    slug: "sample-public-event",
    category: "Event",
    publicationDate: "SAMPLE DATE",
    shortDescription: "Demo content only. Replace with event information approved by MLN.",
    image: null,
    featured: false,
    isDemo: true,
    cta: { label: "Read sample entry", href: "/bulletin/sample-public-event" },
  },
  {
    title: "SAMPLE: Product update placeholder",
    slug: "sample-product-update",
    category: "Product Launch",
    publicationDate: "SAMPLE DATE",
    shortDescription: "Demo content only. Replace with an update approved by MLN.",
    image: null,
    featured: false,
    isDemo: true,
    cta: { label: "Read sample entry", href: "/bulletin/sample-product-update" },
  },
];
