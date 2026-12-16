import { createHash } from "node:crypto";
import {
  detectLanguage,
  detectSentiment,
  redactPersonalDataDetailed,
  suggestCategory,
  type CategorySuggestion,
  type LanguageDetection,
  type RedactionBreakdown,
  type SentimentResult,
} from "./relay-intel";

export interface CaseAgentInput {
  title: string;
  category: string;
  location: string;
  channel: string;
  description: string;
  privacyProtected: boolean;
}

export interface CaseAgentResult {
  title: string;
  category: string;
  location: string;
  channel: string;
  description: string;
  checksum: string;
  reasons: string[];
  riskScore: number;
  priority: "routine" | "elevated" | "critical";
  script: string;
  redactions: number;
  normalizedChanges: number;
  language: LanguageDetection;
  sentiment: SentimentResult;
  suggestedCategory: CategorySuggestion;
  riskBreakdown: Array<{ reason: string; weight: number }>;
  redactionBreakdown: RedactionBreakdown;
}

const URGENT_TERMS: Array<[RegExp, number, string]> = [
  [/\b(fire|burning|explosion|gas leak|incendie|feu de|moto|maeneo ya moto)\b/i, 45, "fire or explosion risk"],
  [/\b(flood|flooded|rising water|storm damage|inondation|inondé|mafuriko)\b/i, 35, "flood or storm damage"],
  [/\b(injur(?:y|ed|ies)|casualt(?:y|ies)|trapped|unconscious|blessés?|coincés?|majerahi)\b/i, 50, "risk to life or injury"],
  [/\b(violence|attack|weapon|threat|assault|agression|arme|vurugu|ushambulio)\b/i, 45, "violence or personal threat"],
  [/\b(collapse|collapsed|structural failure|effondrement|imeanguka|kuanguka)\b/i, 45, "structural failure"],
  [/\b(urgent|emergency|immediate danger|critical|urgence|danger immédiat|haraka|dharura)\b/i, 25, "explicit urgency"],
  // Arabic lexicon (no \b anchors: JS \b is ASCII-only and would never match).
  [/حريق|انفجار|تسرّب غاز|تسرب غاز/, 45, "fire or explosion risk"],
  [/فيضان|غمرت المياه|سيول/, 35, "flood or storm damage"],
  [/إصابة|إصابات|جريح|جرحى|مصاب|محاصر|محاصرون/, 50, "risk to life or injury"],
  [/عنف|اعتداء|سلاح|تهديد/, 45, "violence or personal threat"],
  [/انهيار|انهار|انهارت/, 45, "structural failure"],
  [/عاجل|طارئ|خطر فوري/, 25, "explicit urgency"],
];

export function normalizeText(value: string): { value: string; changes: number } {
  const normalized = value.normalize("NFKC");
  const cleaned = normalized
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .replace(/[ \t]+/g, " ")
    .replace(/\s*\n\s*/g, "\n")
    .trim();
  return { value: cleaned, changes: cleaned === value ? 0 : 1 };
}

export function redactPersonalData(value: string): { value: string; redactions: number } {
  const detailed = redactPersonalDataDetailed(value);
  return { value: detailed.value, redactions: detailed.total };
}

export function detectScript(value: string): string {
  if (/\p{Script=Arabic}/u.test(value)) return "Arabic";
  if (/\p{Script=Devanagari}/u.test(value)) return "Devanagari";
  if (/\p{Script=Han}/u.test(value)) return "Han";
  if (/\p{Script=Cyrillic}/u.test(value)) return "Cyrillic";
  return "Latin";
}

export function classifyRisk(input: Pick<CaseAgentInput, "title" | "description" | "category">): {
  priority: "routine" | "elevated" | "critical";
  riskScore: number;
  reasons: string[];
  factors: Array<{ reason: string; weight: number }>;
} {
  const text = `${input.title} ${input.description}`;
  const reasons: string[] = [];
  const factors: Array<{ reason: string; weight: number }> = [];
  let score = 0;
  for (const [pattern, weight, reason] of URGENT_TERMS) {
    if (pattern.test(text)) {
      score += weight;
      if (!reasons.includes(reason)) reasons.push(reason);
      factors.push({ reason, weight });
    }
  }
  if (/\b(safety|health|infrastructure|security)\b/i.test(input.category)) {
    score += 10;
    factors.push({ reason: "safety-sensitive category", weight: 10 });
  }
  score = Math.min(100, score);
  return {
    priority: score >= 70 ? "critical" : score >= 35 ? "elevated" : "routine",
    riskScore: score,
    reasons,
    factors,
  };
}

export function runIntakeAgent(input: CaseAgentInput): CaseAgentResult {
  const title = normalizeText(input.title);
  const category = normalizeText(input.category);
  const location = normalizeText(input.location);
  const channel = normalizeText(input.channel);
  const description = normalizeText(input.description);
  const normalizedChanges = [title, category, location, channel, description]
    .reduce((total, field) => total + field.changes, 0);

  const emptyBreakdown = (value: string): RedactionBreakdown => ({ email: 0, phone: 0, identifier: 0, total: 0, value });
  const protectedTitle = input.privacyProtected ? redactPersonalDataDetailed(title.value) : emptyBreakdown(title.value);
  const protectedCategory = input.privacyProtected ? redactPersonalDataDetailed(category.value) : emptyBreakdown(category.value);
  const protectedLocation = input.privacyProtected ? redactPersonalDataDetailed(location.value) : emptyBreakdown(location.value);
  const protectedChannel = input.privacyProtected ? redactPersonalDataDetailed(channel.value) : emptyBreakdown(channel.value);
  const protectedDescription = input.privacyProtected ? redactPersonalDataDetailed(description.value) : emptyBreakdown(description.value);

  const normalizedCase = {
    title: protectedTitle.value,
    category: protectedCategory.value,
    location: protectedLocation.value || "Not specified",
    channel: protectedChannel.value,
    description: protectedDescription.value,
  };
  const risk = classifyRisk(normalizedCase);
  const fullText = `${normalizedCase.title} ${normalizedCase.description}`;
  const redactionBreakdown: RedactionBreakdown = {
    email: [protectedTitle, protectedCategory, protectedLocation, protectedChannel, protectedDescription].reduce((total, field) => total + field.email, 0),
    phone: [protectedTitle, protectedCategory, protectedLocation, protectedChannel, protectedDescription].reduce((total, field) => total + field.phone, 0),
    identifier: [protectedTitle, protectedCategory, protectedLocation, protectedChannel, protectedDescription].reduce((total, field) => total + field.identifier, 0),
    total: 0,
    value: "",
  };
  redactionBreakdown.total = redactionBreakdown.email + redactionBreakdown.phone + redactionBreakdown.identifier;

  return {
    ...normalizedCase,
    checksum: createHash("sha256").update(JSON.stringify(normalizedCase)).digest("hex"),
    riskScore: risk.riskScore,
    priority: risk.priority,
    reasons: risk.reasons,
    script: detectScript(fullText),
    redactions: redactionBreakdown.total,
    normalizedChanges,
    language: detectLanguage(fullText),
    sentiment: detectSentiment(fullText),
    suggestedCategory: suggestCategory(fullText, normalizedCase.category),
    riskBreakdown: risk.factors,
    redactionBreakdown,
  };
}
