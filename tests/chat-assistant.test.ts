import { describe, expect, test } from "bun:test";
import { estimateDelivery, findGifts, buildWhatsAppHandoff, type ChatProduct } from "../src/lib/chatAssistant";

describe("delivery charges", () => {
  test("Dhaka costs 80 Tk", () => { expect(estimateDelivery("dhaka")?.charge).toBe(80); expect(estimateDelivery("ঢাকা")?.charge).toBe(80); });
  test("outside Dhaka costs 130 Tk", () => { expect(estimateDelivery("Kishoreganj")?.charge).toBe(130); expect(estimateDelivery("Chattogram")?.charge).toBe(130); });
});

const p = (name: string, price: number, category: string, extra: Partial<ChatProduct> = {}): ChatProduct => ({ id: name, name, price, category, in_stock: true, ...extra });
describe("gift finder", () => {
  const catalog = [p("Clay A", 300, "Clay Jewellery"), p("Ring", 4200, "Rings"), p("Necklace", 12500, "Necklaces"), p("Soon", 400, "Upcoming"), p("Gone", 350, "Clay Jewellery", { in_stock: false })];
  test("only shows buyable items inside the budget", () => {
    const r = findGifts(catalog, "friend", "boishakh", "under500");
    expect(r.exact).toBe(true);
    expect(r.items.map((i) => i.name)).toEqual(["Clay A"]);
  });
});

test("WhatsApp hand-off includes recent questions", () => {
  const url = buildWhatsAppHandoff([{ role: "user", content: "price koto?" }, { role: "assistant", content: "x" }]);
  expect(url.startsWith("https://wa.me/8801308697630?text=")).toBe(true);
  expect(decodeURIComponent(url)).toContain("price koto?");
});
