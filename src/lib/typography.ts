const MINOR_WORDS = new Set([
  "a", "an", "the", "and", "but", "or", "nor", "for", "yet", "so",
  "at", "by", "from", "in", "into", "of", "on", "onto", "per", "to", "via", "with", "as",
]);

const PRESERVED_TOKENS = new Map<string, string>([
  ["mln", "MLN"],
  ["sec", "SEC"],
  ["pdf", "PDF"],
  ["url", "URL"],
  ["usb", "USB"],
  ["ac", "AC"],
  ["dc", "DC"],
  ["hz", "Hz"],
  ["v", "V"],
  ["uf", "µF"],
  ["µf", "µF"],
  ["μf", "μF"],
  ["kw", "kW"],
  ["kva", "kVA"],
  ["php", "PHP"],
  ["id", "ID"],
  ["ids", "IDs"],
  ["qa", "QA"],
  ["it", "IT"],
  ["os", "OS"],
  ["ios", "iOS"],
  ["macos", "macOS"],
  ["voltshield", "VoltShield"],
  ["cardiovolt", "CardioVolt"],
  ["silvervolt", "SilverVolt"],
  ["goldvolt", "GoldVolt"],
  ["diamondvolt", "DiamondVolt"],
]);

function formatWord(raw: string, forceCapitalize: boolean): string {
  const match = /^([^A-Za-z0-9µμ]*)(.*?)([^A-Za-z0-9µμ]*)$/u.exec(raw);
  if (!match) return raw;
  const [, lead, core, tail] = match;
  if (!core) return raw;

  // Handle hyphenated compounds (e.g., "power-management" -> "Power-Management")
  if (core.includes("-")) {
    const parts = core.split("-");
    return `${lead}${parts.map((part, idx) => formatWord(part, forceCapitalize || idx > 0)).join("-")}${tail}`;
  }

  const lower = core.toLowerCase();
  const preserved = PRESERVED_TOKENS.get(lower);
  if (preserved) return `${lead}${preserved}${tail}`;

  // Preserve intentional mixed-case brand/unit tokens (e.g., iPhone, kWh) or pure digits
  if (/^\d+$/u.test(core) || (/[A-Z]/u.test(core.slice(1)) && /[a-z]/u.test(core))) {
    return `${lead}${core}${tail}`;
  }

  if (!forceCapitalize && MINOR_WORDS.has(lower)) {
    return `${lead}${lower}${tail}`;
  }

  return `${lead}${lower.charAt(0).toUpperCase()}${lower.slice(1)}${tail}`;
}

/**
 * Formats public headings, navigation labels, and primary action labels in
 * consistent English Title Case while preserving acronyms, brand names, and units.
 */
export function toTitleCase(input: string): string {
  if (!input || !input.trim()) return input;
  const tokens = input.trim().split(/\s+/u);
  return tokens
    .map((token, index) => {
      const prev = index > 0 ? tokens[index - 1] : "";
      const afterBreak = /[:—–?!]$/u.test(prev) || prev === "-" || prev === "·";
      const isEdge = index === 0 || index === tokens.length - 1;
      return formatWord(token, isEdge || afterBreak);
    })
    .join(" ");
}
