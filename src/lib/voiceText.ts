// Language detection and speech cleanup for the Chitraboli AI assistant.
export type ChatLanguage = "bn" | "en" | "hi" | "ar" | "ur" | "zh" | "ja" | "ko" | "ru" | "es" | "fr" | "de";

const SCRIPTS: Array<[RegExp, ChatLanguage]> = [
  [/[\u0980-\u09FF]/g, "bn"], [/[\u0900-\u097F]/g, "hi"], [/[\u0600-\u06FF]/g, "ar"],
  [/[\u3040-\u30FF]/g, "ja"], [/[\u4E00-\u9FFF]/g, "zh"], [/[\uAC00-\uD7AF]/g, "ko"], [/[\u0400-\u04FF]/g, "ru"],
];
const BANGLISH = /\b(ami|apni|apnar|koto|ache|achhe|kivabe|kemon|dam|pathaben|korbo|chai|bhai|apu|dhonnobad|kothay|kobe|hobe|na|ki)\b/gi;
const LATIN_HINTS: Array<[RegExp, ChatLanguage]> = [
  [/\b(hola|gracias|precio|quiero|envío|cuánto)\b/gi, "es"],
  [/\b(bonjour|merci|prix|livraison|combien|je|vous)\b/gi, "fr"],
  [/\b(hallo|danke|preis|lieferung|ich|bitte)\b/gi, "de"],
];

/** Detects the reply language from what the customer typed; Banglish counts as Bengali. */
export function detectLanguage(text: string, fallback: ChatLanguage = "en"): ChatLanguage {
  const t = text.trim();
  if (!t) return fallback;
  let best: ChatLanguage | null = null, bestCount = 0;
  for (const [re, lang] of SCRIPTS) {
    const n = t.match(re)?.length ?? 0;
    if (n > bestCount) { best = lang; bestCount = n; }
  }
  if (best === "ar" && /[ٹڈڑںھےۓ]/.test(t)) best = "ur";
  if (best) return best;
  if ((t.match(BANGLISH)?.length ?? 0) >= 2) return "bn";
  for (const [re, lang] of LATIN_HINTS) if ((t.match(re)?.length ?? 0) >= 1) return lang;
  return /[a-z]/i.test(t) ? "en" : fallback;
}

export const SPEECH_LOCALE: Record<ChatLanguage, string> = {
  bn: "bn-BD", en: "en-US", hi: "hi-IN", ar: "ar-SA", ur: "ur-PK", zh: "zh-CN", ja: "ja-JP",
  ko: "ko-KR", ru: "ru-RU", es: "es-ES", fr: "fr-FR", de: "de-DE",
};

/** Turns chat markdown into calm, well-paced text for text-to-speech. */
export function cleanForSpeech(text: string, maxSentence = 180): string {
  let s = text
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/https?:\/\/\S+/g, " ")
    .replace(/[*_`~#>|]+/g, "")
    .replace(/^\s*(?:[-•▪◦]|\d+[.)])\s+/gm, "")
    .replace(/\p{Extended_Pictographic}|\uFE0F|\u200D/gu, "")
    .replace(/৳\s?([\d,]+)/g, "$1 taka")
    .replace(/\n{2,}/g, ". ")
    .replace(/\n/g, ", ")
    .replace(/:\s*,/g, ":").replace(/\s+([,.!?।])/g, "$1")
    .replace(/([,.!?।]){2,}/g, "$1")
    .replace(/\s{2,}/g, " ")
    .trim();
  // Break run-on sentences at commas so the voice has natural pauses.
  s = s.split(/(?<=[.!?।])\s+/).map((sentence) => {
    if (sentence.length <= maxSentence) return sentence;
    const parts = sentence.split(/,\s*/); const out: string[] = []; let cur = "";
    for (const p of parts) {
      if (cur && (cur + ", " + p).length > maxSentence) { out.push(cur + "."); cur = p; }
      else cur = cur ? cur + ", " + p : p;
    }
    if (cur) out.push(cur);
    return out.join(" ");
  }).join(" ");
  return s.replace(/^[,.\s]+/, "");
}
