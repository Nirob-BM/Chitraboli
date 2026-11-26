// Pure helpers for the Chitraboli AI chat: delivery estimates, gift matching,
// material labels and the WhatsApp hand-off summary.

export const DHAKA_DELIVERY_CHARGE = 80;
export const OUTSIDE_DHAKA_DELIVERY_CHARGE = 130;
export const WHATSAPP_NUMBER = "8801308697630";

export const POPULAR_DISTRICTS = ["Dhaka", "Chattogram", "Sylhet", "Kishoreganj", "Rajshahi", "Khulna", "Barishal", "Rangpur"];

const DHAKA_ALIASES = ["dhaka", "ঢাকা", "dhaka city", "dacca"];

export interface DeliveryEstimate {
  district: string;
  insideDhaka: boolean;
  charge: number;
  days: string;
}

export function estimateDelivery(rawDistrict: string): DeliveryEstimate | null {
  const district = rawDistrict.replace(/[^\p{L}\p{M}\s-]/gu, "").trim().replace(/\s+/g, " ");
  if (district.length < 2 || district.length > 40) return null;
  const insideDhaka = DHAKA_ALIASES.includes(district.toLowerCase());
  const pretty = /^[a-z]/i.test(district) ? district.replace(/\b\w/g, (c) => c.toUpperCase()) : district;
  return {
    district: pretty,
    insideDhaka,
    charge: insideDhaka ? DHAKA_DELIVERY_CHARGE : OUTSIDE_DHAKA_DELIVERY_CHARGE,
    days: insideDhaka ? "1–2" : "2–4",
  };
}

export interface ChatProduct {
  id: string;
  slug?: string | null;
  name: string;
  price: number;
  category: string;
  description?: string | null;
  image_url?: string | null;
  images?: string[] | null;
  in_stock?: boolean | null;
  stock_quantity?: number | null;
}

export function materialFor(p: Pick<ChatProduct, "name" | "category" | "description">): string {
  const text = `${p.name} ${p.category} ${p.description ?? ""}`.toLowerCase();
  if (text.includes("clay") || text.includes("মাটি")) return "Handmade clay";
  if (text.includes("rose gold")) return "Rose gold";
  if (text.includes("silver")) return "Silver";
  if (text.includes("pearl")) return "Pearl";
  if (text.includes("crystal")) return "Crystal";
  if (text.includes("gold")) return "Gold-tone";
  return "Handcrafted";
}

export function isBuyable(p: ChatProduct): boolean {
  return p.in_stock !== false && p.stock_quantity !== 0 && p.category !== "Upcoming";
}

export const BUDGETS = [
  { id: "under500", min: 0, max: 500 },
  { id: "500to3000", min: 500, max: 3000 },
  { id: "3000to8000", min: 3000, max: 8000 },
  { id: "over8000", min: 8000, max: Infinity },
] as const;
export type BudgetId = (typeof BUDGETS)[number]["id"];

const OCCASION_CATEGORIES: Record<string, string[]> = {
  wedding: ["Necklaces", "Bangles"],
  boishakh: ["Clay Jewellery", "Bangles"],
  birthday: ["Earrings", "Rings"],
  eid: ["Earrings", "Necklaces", "Bangles"],
};
const RECIPIENT_CATEGORIES: Record<string, string[]> = {
  mother: ["Bangles", "Necklaces"],
  partner: ["Rings", "Necklaces"],
  friend: ["Earrings", "Clay Jewellery"],
  myself: [],
};

export function findGifts(products: ChatProduct[], recipient: string, occasion: string, budget: BudgetId, limit = 6): { items: ChatProduct[]; exact: boolean } {
  const range = BUDGETS.find((b) => b.id === budget) ?? BUDGETS[1];
  const wanted = new Set([...(OCCASION_CATEGORIES[occasion] ?? []), ...(RECIPIENT_CATEGORIES[recipient] ?? [])]);
  const buyable = products.filter(isBuyable);
  const score = (p: ChatProduct) => (OCCASION_CATEGORIES[occasion]?.includes(p.category) ? 2 : 0) + (wanted.has(p.category) ? 1 : 0);
  const inBudget = buyable.filter((p) => p.price >= range.min && p.price <= range.max);
  if (inBudget.length) {
    return { items: [...inBudget].sort((a, b) => score(b) - score(a) || a.price - b.price).slice(0, limit), exact: true };
  }
  const mid = Number.isFinite(range.max) ? (range.min + range.max) / 2 : range.min;
  return { items: [...buyable].sort((a, b) => Math.abs(a.price - mid) - Math.abs(b.price - mid)).slice(0, limit), exact: false };
}

/** Products whose names the assistant mentioned, in catalogue order. */
export function productsMentioned(text: string, products: ChatProduct[], limit = 6): ChatProduct[] {
  const clean = (s: string) => s.replace(/["“”'🌿🌈]/gu, "").replace(/\s+/g, " ").trim().toLowerCase();
  const hay = clean(text);
  return products.filter((p) => clean(p.name).length >= 3 && hay.includes(clean(p.name))).slice(0, limit);
}

export function buildWhatsAppHandoff(messages: { role: string; content: string }[]): string {
  const recent = messages.filter((m) => m.role === "user" && m.content.trim()).slice(-5)
    .map((m) => `• ${m.content.trim().slice(0, 200)}`);
  const body = recent.length
    ? `Hi Chitraboli! I was chatting with your AI assistant and need help from a person.\n\nMy recent questions:\n${recent.join("\n")}`
    : "Hi Chitraboli! I'd like to talk to a person about your jewellery.";
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(body.slice(0, 1500))}`;
}
