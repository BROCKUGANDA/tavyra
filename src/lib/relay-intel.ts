/**
 * TAVYRA Relay Intelligence — deterministic, DB-free helpers used by
 * intake, the operations workspace and analytics.
 *
 * No function here fabricates external facts: language, sentiment, category
 * suggestions, similarity and SLA states are computed from the supplied
 * report text and explicit policy defaults. Every helper is pure so the
 * rules are unit-testable and identical on server and client.
 */

export type SupportedLanguage = "en" | "fr" | "sw" | "ar";

export const LANGUAGE_LABELS: Record<SupportedLanguage, string> = {
  en: "English",
  fr: "French",
  sw: "Swahili",
  ar: "Arabic",
};

const LANGUAGE_VOCABULARY: Record<Exclude<SupportedLanguage, "ar">, string[]> = {
  en: ["the", "and", "road", "water", "flood", "flooded", "street", "waste", "broken", "residents", "area", "school", "urgent", "after", "night", "danger"],
  fr: ["le", "la", "les", "des", "une", "est", "sur", "avec", "route", "eau", "inondation", "rue", "quartier", "probleme", "besoin", "habitants", "apres"],
  sw: ["ya", "na", "wa", "kwa", "ni", "barabara", "maji", "mafuriko", "taka", "shule", "watu", "mtaa", "tatizo", "karibu", "baada", "usiku"],
};

export interface LanguageDetection {
  code: SupportedLanguage;
  label: string;
  confidence: number;
}

export function detectLanguage(text: string): LanguageDetection {
  if (/\p{Script=Arabic}/u.test(text)) {
    return { code: "ar", label: LANGUAGE_LABELS.ar, confidence: 0.98 };
  }
  const words = text.toLowerCase().match(/[\p{L}']+/gu) ?? [];
  const scores: Array<[Exclude<SupportedLanguage, "ar">, number]> = [
    ["en", 0],
    ["fr", 0],
    ["sw", 0],
  ];
  for (const word of words) {
    for (const [code, vocabulary] of Object.entries(LANGUAGE_VOCABULARY) as Array<[Exclude<SupportedLanguage, "ar">, string[]]>) {
      if (vocabulary.includes(word)) {
        const entry = scores.find(([candidate]) => candidate === code);
        if (entry) entry[1] += 1;
      }
    }
  }
  const total = scores.reduce((sum, [, score]) => sum + score, 0);
  if (total === 0) return { code: "en", label: LANGUAGE_LABELS.en, confidence: 0.5 };
  const [best, bestScore] = [...scores].sort((a, b) => b[1] - a[1])[0];
  return {
    code: best,
    label: LANGUAGE_LABELS[best],
    confidence: Math.min(0.99, Math.round((bestScore / total) * 100) / 100),
  };
}

export type Sentiment = "calm" | "concerned" | "distressed";

const DISTRESS_TERMS = /\b(trapped|injured|injur(?:y|ies)|casualt(?:y|ies)|fire|burning|explosion|collapse|collapsed|unconscious|immediate danger|severe|desperate|violence|attack|weapon|urgent)\b|محاصر|إصابات|حريق|انهيار|عاجل/i;
const CONCERNED_TERMS = /\b(flood|flooded|damaged|broken|leaking|blocked|overflow(?:ing)?|issue|problem|hazard|outage|delay|missing|unsafe|dirty|smell|illegal)\b|فيضان|انهار|تلف/i;

export interface SentimentResult {
  label: Sentiment;
  score: number;
  signals: string[];
}

export function detectSentiment(text: string): SentimentResult {
  const signals: string[] = [];
  let score = 0;
  if (DISTRESS_TERMS.test(text)) {
    score += 2;
    signals.push("distress language");
  }
  if (CONCERNED_TERMS.test(text)) {
    score += 1;
    signals.push("concern language");
  }
  if (!signals.length) return { label: "calm", score: 0, signals };
  return { label: score >= 2 ? "distressed" : "concerned", score, signals };
}

const CATEGORY_HINTS: Array<{ category: string; pattern: RegExp }> = [
  { category: "Flooding", pattern: /\b(flood|flooded|flooding|water covers|rising water|drain(?:age)?|storm|inondation|mafuriko)\b|فيضان|غمرت/i },
  { category: "Water access", pattern: /\b(water point|borehole|tap|pipe|water supply|no water|pressure|leak|maji|eau courante|puits)\b|مياه/i },
  { category: "Waste", pattern: /\b(waste|garbage|trash|refuse|dump|dumping|sewer|litter|déchets|taka)\b|نفايات/i },
  { category: "Lighting", pattern: /\b(street\s?light|streetlight|lamp|lighting|light pole|dark road|bulb|éclairage)\b|إنارة/i },
  { category: "Public safety", pattern: /\b(safety|danger|hazard|trapped|injur|security|violence|exposed wire|electrocution)\b|خطر|أمان/i },
  { category: "Facilities", pattern: /\b(school|clinic|hospital|toilet|latrine|building|facility|playground|market stall)\b|مدرسة|مستشفى/i },
  { category: "Infrastructure", pattern: /\b(road|bridge|pothole|drain cover|manhole|sidewalk|pavement|sign(?:al)?|power|electricity|pylon|cable|barabara|route)\b|طريق|جسر/i },
];

export interface CategorySuggestion {
  category: string;
  confidence: number;
  alternatives: string[];
}

export function suggestCategory(text: string, fallback = "Infrastructure"): CategorySuggestion {
  const matches = CATEGORY_HINTS
    .map(({ category, pattern }) => ({ category, hits: (text.match(new RegExp(pattern.source, `${pattern.flags.replace("g", "")}g`)) ?? []).length }))
    .filter((entry) => entry.hits > 0)
    .sort((a, b) => b.hits - a.hits || a.category.localeCompare(b.category));
  if (!matches.length) return { category: fallback, confidence: 0.35, alternatives: [] };
  const [best, ...rest] = matches;
  return {
    category: best.category,
    confidence: Math.min(0.97, Math.round((0.55 + best.hits * 0.12) * 100) / 100),
    alternatives: rest.slice(0, 3).map((entry) => entry.category),
  };
}

export interface RedactionBreakdown {
  email: number;
  phone: number;
  identifier: number;
  total: number;
  value: string;
}

/**
 * Detailed PII redaction. Keeps the existing email/phone behaviour and adds
 * labelled identifier redaction (e.g. "NIN: AB1234567", "passport no. X123").
 * Unlabelled short numbers such as "Ward 42" remain intact on purpose.
 */
export function redactPersonalDataDetailed(value: string): RedactionBreakdown {
  let email = 0;
  let phone = 0;
  let identifier = 0;
  let output = value.replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, () => {
    email += 1;
    return "[email redacted]";
  });
  output = output.replace(/(?:\+?\d[\d\s().-]{7,}\d)/g, (candidate) => {
    const digits = candidate.replace(/\D/g, "");
    if (digits.length < 8 || digits.length > 15) return candidate;
    phone += 1;
    return "[phone redacted]";
  });
  output = output.replace(/\b(?:national\s+id|nida|nin|passport|licen[cs]e|id\s*(?:number|no\.?))\s*[:#-]?\s*[A-Z0-9-]{5,18}\b/gi, () => {
    identifier += 1;
    return "[identifier redacted]";
  });
  return { email, phone, identifier, total: email + phone + identifier, value: output };
}

const STOP_WORDS = new Set([
  "the", "and", "for", "with", "from", "that", "this", "after", "near", "into", "over", "under", "have", "has", "was", "were", "are", "its", "our",
  "une", "les", "des", "dans", "avec", "pour", "sur", "par", "est", "sont",
  "kwa", "katika", "baada", "hii", "hiyo", "wa", "na", "ya",
]);

export function textTokens(text: string): string[] {
  return (text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [])
    .filter((token) => token.length >= 3 && !STOP_WORDS.has(token));
}

/** Jaccard similarity over normalized tokens (0..1), used for duplicate hints. */
export function textSimilarity(left: string, right: string): number {
  const a = new Set(textTokens(left));
  const b = new Set(textTokens(right));
  if (!a.size || !b.size) return 0;
  let intersection = 0;
  for (const token of a) if (b.has(token)) intersection += 1;
  const union = a.size + b.size - intersection;
  return union === 0 ? 0 : Math.round((intersection / union) * 100) / 100;
}

export function normalizeTag(value: string): string | null {
  const normalized = value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 32);
  return normalized.length >= 2 ? normalized : null;
}

export function sanitizeTags(values: string[] | undefined, max = 12): string[] {
  if (!values?.length) return [];
  const output: string[] = [];
  for (const value of values) {
    if (typeof value !== "string") continue;
    const tag = normalizeTag(value);
    if (tag && !output.includes(tag)) output.push(tag);
    if (output.length >= max) break;
  }
  return output;
}

export type SlaState = "on_track" | "due_soon" | "overdue" | "met" | "breached";

export interface SlaPolicyDefaults {
  category: string;
  priority: string;
  responseMinutes: number;
  resolutionMinutes: number;
}

/** Default SLA matrix by priority (minutes) with category modifiers. */
export const DEFAULT_SLA_POLICIES: SlaPolicyDefaults[] = [
  { category: "Flooding", priority: "critical", responseMinutes: 15, resolutionMinutes: 180 },
  { category: "Flooding", priority: "elevated", responseMinutes: 45, resolutionMinutes: 480 },
  { category: "Flooding", priority: "routine", responseMinutes: 180, resolutionMinutes: 1440 },
  { category: "Public safety", priority: "critical", responseMinutes: 10, resolutionMinutes: 120 },
  { category: "Public safety", priority: "elevated", responseMinutes: 30, resolutionMinutes: 360 },
  { category: "Public safety", priority: "routine", responseMinutes: 120, resolutionMinutes: 720 },
  { category: "any", priority: "critical", responseMinutes: 20, resolutionMinutes: 240 },
  { category: "any", priority: "elevated", responseMinutes: 60, resolutionMinutes: 720 },
  { category: "any", priority: "routine", responseMinutes: 240, resolutionMinutes: 2880 },
];

export function resolveSlaPolicy(
  category: string,
  priority: string,
  policies: SlaPolicyDefaults[] = DEFAULT_SLA_POLICIES,
): SlaPolicyDefaults {
  return (
    policies.find((p) => p.category.toLowerCase() === category.toLowerCase() && p.priority === priority) ??
    policies.find((p) => p.category === "any" && p.priority === priority) ??
    policies.find((p) => p.category === "any" && p.priority === "routine") ??
    DEFAULT_SLA_POLICIES[DEFAULT_SLA_POLICIES.length - 1]
  );
}

export function computeSlaDueAt(
  createdAt: Date,
  category: string,
  priority: string,
  policies: SlaPolicyDefaults[] = DEFAULT_SLA_POLICIES,
): Date {
  const policy = resolveSlaPolicy(category, priority, policies);
  return new Date(createdAt.getTime() + policy.resolutionMinutes * 60_000);
}

export function computeSlaState(
  input: { stage: string; dueAt?: Date | string | null; executedAt?: Date | string | null; archivedAt?: Date | string | null },
  now: Date = new Date(),
): { state: SlaState; remainingMinutes: number | null } {
  if (input.archivedAt) return { state: "met", remainingMinutes: null };
  const dueAt = input.dueAt ? new Date(input.dueAt) : null;
  const completed = input.stage === "resolved" || input.stage === "executed";
  if (completed) {
    if (!dueAt) return { state: "met", remainingMinutes: 0 };
    const finishedAt = input.executedAt ? new Date(input.executedAt) : now;
    return finishedAt.getTime() <= dueAt.getTime()
      ? { state: "met", remainingMinutes: 0 }
      : { state: "breached", remainingMinutes: 0 };
  }
  if (!dueAt) return { state: "on_track", remainingMinutes: null };
  const remainingMinutes = Math.round((dueAt.getTime() - now.getTime()) / 60_000);
  if (remainingMinutes < 0) return { state: "overdue", remainingMinutes };
  if (remainingMinutes <= 120) return { state: "due_soon", remainingMinutes };
  return { state: "on_track", remainingMinutes };
}

export function deterministicClarifyingQuestions(input: {
  location?: string;
  description?: string;
  category?: string;
}): string[] {
  const questions: string[] = [];
  const location = input.location?.trim() ?? "";
  const description = input.description?.trim() ?? "";
  if (!location || location.toLowerCase() === "not specified") {
    questions.push("Where is the issue located? Add a street, ward, landmark or coordinates.");
  }
  if (description.length < 40) {
    questions.push("What did you observe, and when did it start?");
  }
  if (!input.category || input.category.trim().length < 2) {
    questions.push("Which category best describes the issue?");
  }
  return questions;
}

export interface AgingBucket {
  label: string;
  count: number;
}

export function agingBucket(createdAt: Date | string, now: Date = new Date()): string {
  const hours = (now.getTime() - new Date(createdAt).getTime()) / 3_600_000;
  if (hours < 24) return "0–1 day";
  if (hours < 72) return "1–3 days";
  if (hours < 168) return "3–7 days";
  return "7+ days";
}
