export interface ModerationResult {
  approved: boolean;
  score: number;
  flags: string[];
  userMessage?: string;
}

const DRUG_KEYWORDS = [
  "cocaine",
  "cocaïne",
  "cannabis",
  "marijuana",
  "heroine",
  "héroïne",
  "heroin",
  "meth",
  "methamphetamine",
  "methamphétamine",
  "amphetamine",
  "amphétamine",
  "drogue",
  "ecstasy",
  "mdma",
  "crack",
  "joint",
  "weed",
  "haschisch",
  "hashish",
  "lsd",
  "spice",
  "fentanyl",
  "opium",
  "ketamine",
  "kétamine",
  "beuh",
  "dealer",
  "dealeur",
  "truffes magiques",
  "psilocybine",
];

const PORN_KEYWORDS = [
  "porno",
  "pornographie",
  "pornographique",
  "porn",
  "xxx",
  "onlyfans",
  "nudite",
  "nudité",
  "nue",
  "nus",
  "nu ",
  "sexe",
  "sexuel",
  "sexuelle",
  "érotique",
  "erotique",
  "naked",
  "nude",
  "nsfw",
  "fellation",
  "masturb",
  "penis",
  "vagin",
  "seins nus",
];

function normalizeText(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function containsKeyword(text: string, keyword: string): boolean {
  const normalized = normalizeText(keyword);
  const pattern = new RegExp(`(?:^|[^a-z0-9])${escapeRegex(normalized)}(?:[^a-z0-9]|$)`, "i");
  return pattern.test(text);
}

function scanTextKeywords(title: string, description: string): string[] {
  const text = normalizeText(`${title}\n${description}`);
  const flags: string[] = [];

  if (DRUG_KEYWORDS.some((keyword) => containsKeyword(text, keyword))) {
    flags.push("illicit");
  }
  if (PORN_KEYWORDS.some((keyword) => containsKeyword(text, keyword))) {
    flags.push("sexual");
  }

  return flags;
}

function buildUserMessage(flags: string[]): string {
  if (flags.some((f) => f.includes("sexual"))) {
    return "Publication refusée : contenu sexuel ou pornographique interdit sur Loopi.";
  }
  if (flags.some((f) => f.includes("illicit"))) {
    return "Publication refusée : contenu lié à des substances illicites interdit.";
  }
  return "Publication refusée : le texte ne respecte pas les règles Loopi.";
}

/** Modération locale (0 token) : scan mots-clés sur titre + description uniquement. */
export async function moderateListingContent(input: {
  title: string;
  description: string;
  imageUrls: string[];
  category?: string;
}): Promise<ModerationResult> {
  void input.imageUrls;
  void input.category;

  const keywordFlags = scanTextKeywords(input.title, input.description);
  if (keywordFlags.length > 0) {
    return {
      approved: false,
      score: 1,
      flags: keywordFlags,
      userMessage: buildUserMessage(keywordFlags),
    };
  }

  return {
    approved: true,
    score: 0,
    flags: [],
  };
}
