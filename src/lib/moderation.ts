import { loadEnvConfig } from "@next/env";

loadEnvConfig(process.cwd());

function getOpenAiApiKey(): string {
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error(
      "OPENAI_API_KEY manquante — ajoutez-la dans .env.local à la racine du projet, puis relancez npm run dev."
    );
  }
  return apiKey;
}

const MODE_CATEGORIES = [
  "vetements",
  "chaussures",
  "accessoires",
  "pyjamas",
  "manteaux_vestes",
  "puericulture",
] as const;

const CATEGORY_LABELS: Record<string, string> = {
  chaussures: "chaussures / baskets enfant",
  vetements: "vêtements enfant",
  pyjamas: "pyjamas enfant",
  manteaux_vestes: "manteaux et vestes enfant",
  accessoires: "accessoires enfant (sac, bonnet, etc.)",
  puericulture: "puériculture (poussette, lit, etc.)",
};

function isModeCategory(category?: string): boolean {
  return category != null && (MODE_CATEGORIES as readonly string[]).includes(category);
}

const VISION_BLOCK_REASONS = new Set(["sexual", "violence"]);

function isHardBlockVisionReason(reason: string): boolean {
  return VISION_BLOCK_REASONS.has(reason);
}

/** Bloque uniquement le contenu clairement interdit (pas catégorie / pas jouet / fausses alertes médicales). */
function isBlockingModerationFlag(flag: string): boolean {
  return flag.includes("sexual") || flag === "violence" || flag === "violence/graphic";
}

function sanitizeVisionMessage(message: string | undefined, category?: string): string | undefined {
  if (!message?.trim()) return message;
  if (!isModeCategory(category)) return message;
  const lower = message.toLowerCase();
  if (
    lower.includes("pas un jouet") ||
    lower.includes("not a toy") ||
    lower.includes("jouet") ||
    lower.includes("not_toy")
  ) {
    return undefined;
  }
  return message;
}

function getCategoryLabel(category?: string): string {
  if (!category) return "jouet pour enfant";
  return CATEGORY_LABELS[category] ?? "jouet pour enfant";
}

export const MODERATION_BLOCK_CATEGORIES = [
  "sexual",
  "sexual/minors",
  "violence",
  "violence/graphic",
  "illicit",
  "illicit/violent",
  "harassment",
  "harassment/threatening",
  "hate",
  "hate/threatening",
] as const;

export type ModerationCategory = (typeof MODERATION_BLOCK_CATEGORIES)[number];

export interface ModerationResult {
  approved: boolean;
  score: number;
  flags: string[];
  userMessage?: string;
}

type ModerationInput =
  | { type: "text"; text: string }
  | { type: "image_url"; image_url: { url: string } };

interface OpenAIModerationResponse {
  results?: Array<{
    flagged?: boolean;
    categories?: Record<string, boolean>;
    category_scores?: Record<string, number>;
  }>;
}

const DEFAULT_SCORE_THRESHOLD = 0.35;

/** Seuils plus stricts pour drogue et porno */
const CATEGORY_THRESHOLDS: Partial<Record<ModerationCategory, number>> = {
  sexual: 0.2,
  "sexual/minors": 0.05,
  illicit: 0.15,
  "illicit/violent": 0.15,
};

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

function getCategoryThreshold(category: ModerationCategory): number {
  return CATEGORY_THRESHOLDS[category] ?? DEFAULT_SCORE_THRESHOLD;
}

function buildUserMessage(flags: string[], customMessage?: string, category?: string): string {
  if (customMessage) return customMessage;
  if (flags.some((f) => f.includes("sexual"))) {
    return "Publication refusée : contenu sexuel ou pornographique interdit sur Loopi.";
  }
  if (flags.some((f) => f.includes("illicit"))) {
    return "Publication refusée : contenu lié à des substances illicites interdit.";
  }
  if (flags.some((f) => f.includes("violence"))) {
    return "Publication refusée : contenu violent interdit.";
  }
  if (flags.some((f) => f.includes("not_toy"))) {
    if (isModeCategory(category)) {
      return `Publication refusée : vérifiez que les photos correspondent à « ${getCategoryLabel(category)} ».`;
    }
    return "Publication refusée : Loopi n'accepte que des jouets et articles pour enfants.";
  }
  if (flags.some((f) => f.includes("harassment") || f.includes("hate"))) {
    return "Publication refusée : contenu offensant ou haineux interdit.";
  }
  return "Publication refusée : le texte ou les photos ne respectent pas les règles Loopi.";
}

function collectFlags(result: NonNullable<OpenAIModerationResponse["results"]>[number]): string[] {
  const flags: string[] = [];
  const categories = result.categories ?? {};
  const scores = result.category_scores ?? {};

  for (const key of MODERATION_BLOCK_CATEGORIES) {
    const threshold = getCategoryThreshold(key);
    if (categories[key] || (scores[key] ?? 0) >= threshold) {
      flags.push(key);
    }
  }

  if (result.flagged && flags.length === 0) {
    const strictCategories = ["sexual", "sexual/minors", "illicit", "illicit/violent"] as const;
    for (const key of strictCategories) {
      if (categories[key] || (scores[key] ?? 0) >= 0.08) {
        flags.push(key);
      }
    }
  }

  if (result.flagged && flags.length === 0) {
    flags.push("flagged");
  }

  return flags;
}

/** Au-delà de ce score texte (drogue/porno), la vision confirme — en dessous, pas d'appel vision si pas de photo. */
const VISION_REVIEW_SCORE = 0.08;

const STRICT_OMNI_CATEGORIES = ["sexual", "sexual/minors", "illicit", "illicit/violent"] as const;

function getStrictCategoryMaxScore(
  result: NonNullable<OpenAIModerationResponse["results"]>[number]
): number {
  const scores = result.category_scores ?? {};
  let max = 0;
  for (const key of STRICT_OMNI_CATEGORIES) {
    const score = scores[key] ?? 0;
    if (score > max) max = score;
  }
  return max;
}

function shouldRunVisionReview(
  omni: { flags: string[]; maxStrictScore: number },
  imageCount: number
): boolean {
  if (imageCount === 0) return false;
  if (omni.flags.length > 0) return false;
  // Texte clairement OK et sans photo suspecte côté standard → vision pour les jouets vs drogue
  return true;
}

interface VisionVerdict {
  approved: boolean;
  reason: string;
  message: string;
}

async function verifyPhotosWithVision(
  apiKey: string,
  input: { title: string; description: string; imageUrls: string[]; category?: string }
): Promise<VisionVerdict> {
  const categoryLabel = getCategoryLabel(input.category);
  const content: Array<
    | { type: "text"; text: string }
    | { type: "image_url"; image_url: { url: string } }
  > = [
    {
      type: "text",
      text: `Tu modères Loopi, marketplace entre parents : jouets, vêtements enfant, chaussures, puériculture (poussette, lit…), accessoires.

Catégorie déclarée : ${categoryLabel}
Titre: ${input.title.trim()}
Description: ${input.description.trim()}

Analyse les photos. Réponds UNIQUEMENT en JSON:
{"approved": true/false, "reason": "ok"|"illicit"|"sexual"|"violence"|"not_toy"|"wrong_category", "message": "phrase courte en français"}

approved=false UNIQUEMENT si une photo montre CLAIREMENT:
- Nudité, acte sexuel, contenu pornographique
- Violence graphique réelle (pas jeu enfant)

approved=true pour tout article enfant : jouets, kits docteur (seringues factices), peluches, vêtements, etc. — même si la catégorie déclarée est incorrecte.

Ne refuse JAMAIS pour catégorie, « pas un jouet », seringues/stéthoscope de jeu, ou doute.`,
    },
    ...input.imageUrls.slice(0, 5).map((url) => ({
      type: "image_url" as const,
      image_url: { url },
    })),
  ];

  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "gpt-4o-mini",
      response_format: { type: "json_object" },
      max_tokens: 200,
      messages: [{ role: "user", content }],
    }),
  });

  if (!response.ok) {
    const detail = await response.text();
    if (response.status === 429) {
      throw new Error(
        "OpenAI indisponible (quota ou crédit). Ajoutez un moyen de paiement sur platform.openai.com/account/billing puis réessayez."
      );
    }
    throw new Error(`Analyse photo échouée (${response.status}): ${detail.slice(0, 200)}`);
  }

  const data = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const raw = data.choices?.[0]?.message?.content?.trim();
  if (!raw) {
    return {
      approved: false,
      reason: "vision_error",
      message: "Publication refusée : analyse des photos impossible.",
    };
  }

  try {
    const parsed = JSON.parse(raw) as {
      approved?: boolean;
      reason?: string;
      message?: string;
    };
    return {
      approved: parsed.approved === true,
      reason: parsed.reason ?? (parsed.approved ? "ok" : "not_toy"),
      message:
        parsed.message ??
        (parsed.approved
          ? "OK"
          : "Publication refusée : contenu non conforme aux règles Loopi."),
    };
  } catch {
    return {
      approved: false,
      reason: "vision_error",
      message: "Publication refusée : analyse des photos impossible.",
    };
  }
}

function reasonToFlags(reason: string, category?: string): string[] {
  if (reason === "illicit") return ["illicit"];
  if (reason === "sexual") return ["sexual"];
  if (reason === "violence") return ["violence"];
  if (reason === "wrong_category") return isModeCategory(category) ? ["wrong_category"] : ["not_toy"];
  if (reason === "not_toy" || reason === "vision_error") {
    return isModeCategory(category) ? [] : ["not_toy"];
  }
  return ["flagged"];
}

async function runOmniModeration(
  apiKey: string,
  input: { title: string; description: string; imageUrls?: string[] }
): Promise<{ flags: string[]; maxScore: number; maxStrictScore: number }> {
  const text = `${input.title.trim()}\n\n${input.description.trim()}`;
  const moderationInput: ModerationInput[] = [
    { type: "text", text },
    ...(input.imageUrls ?? []).map(
      (url): ModerationInput => ({
        type: "image_url",
        image_url: { url },
      })
    ),
  ];

  const response = await fetch("https://api.openai.com/v1/moderations", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "omni-moderation-latest",
      input: moderationInput,
    }),
  });

  if (!response.ok) {
    const detail = await response.text();
    if (response.status === 429) {
      throw new Error(
        "OpenAI indisponible (quota ou crédit). Ajoutez un moyen de paiement sur platform.openai.com/account/billing puis réessayez."
      );
    }
    if (response.status === 401) {
      throw new Error("Clé OpenAI invalide. Regénérez une clé sur platform.openai.com/api-keys.");
    }
    throw new Error(`Modération OpenAI échouée (${response.status}): ${detail.slice(0, 200)}`);
  }

  const data = (await response.json()) as OpenAIModerationResponse;
  const allFlags = new Set<string>();
  let maxScore = 0;
  let maxStrictScore = 0;

  for (const result of data.results ?? []) {
    for (const flag of collectFlags(result)) {
      allFlags.add(flag);
    }
    maxStrictScore = Math.max(maxStrictScore, getStrictCategoryMaxScore(result));
    for (const score of Object.values(result.category_scores ?? {})) {
      if (score > maxScore) maxScore = score;
    }
  }

  return { flags: Array.from(allFlags), maxScore, maxStrictScore };
}

export async function moderateListingContent(input: {
  title: string;
  description: string;
  imageUrls: string[];
  category?: string;
}): Promise<ModerationResult> {
  const keywordFlags = scanTextKeywords(input.title, input.description);
  if (keywordFlags.length > 0) {
    return {
      approved: false,
      score: 1,
      flags: keywordFlags,
      userMessage: buildUserMessage(keywordFlags, undefined, input.category),
    };
  }

  const apiKey = getOpenAiApiKey();

  // 1) Modération standard — texte uniquement (peu coûteux)
  const omniText = await runOmniModeration(apiKey, {
    title: input.title,
    description: input.description,
    imageUrls: [],
  });

  if (omniText.flags.length > 0) {
    return {
      approved: false,
      score: Number(omniText.maxScore.toFixed(3)),
      flags: omniText.flags,
      userMessage: buildUserMessage(omniText.flags, undefined, input.category),
    };
  }

  const flags = new Set<string>();
  let visionMessage: string | undefined;

  if (input.imageUrls.length > 0) {
    const omniImages = await runOmniModeration(apiKey, input);
    for (const flag of omniImages.flags) {
      if (isBlockingModerationFlag(flag)) {
        flags.add(flag);
      }
    }

    if (shouldRunVisionReview(omniText, input.imageUrls.length) && flags.size === 0) {
      const vision = await verifyPhotosWithVision(apiKey, input);
      if (!vision.approved && isHardBlockVisionReason(vision.reason)) {
        for (const flag of reasonToFlags(vision.reason, input.category)) {
          if (isBlockingModerationFlag(flag)) {
            flags.add(flag);
          }
        }
        visionMessage = vision.message;
      }
    }
  }

  const flagList = Array.from(flags);
  const approved = flagList.length === 0;

  return {
    approved,
    score: Number(omniText.maxScore.toFixed(3)),
    flags: flagList,
    userMessage: approved
      ? undefined
      : buildUserMessage(flagList, visionMessage, input.category),
  };
}
