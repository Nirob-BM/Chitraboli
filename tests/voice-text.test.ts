import { describe, expect, test } from "bun:test";
import { cleanForSpeech, detectLanguage } from "../src/lib/voiceText";

describe("language detection", () => {
  test("Bengali script replies in Bengali", () => expect(detectLanguage("দাম কত?")).toBe("bn"));
  test("Banglish replies in Bengali", () => expect(detectLanguage("delivery charge koto ache?")).toBe("bn"));
  test("Hindi script replies in Hindi", () => expect(detectLanguage("कीमत क्या है")).toBe("hi"));
  test("English stays English", () => expect(detectLanguage("Show me earrings")).toBe("en"));
  test("Arabic script is detected", () => expect(detectLanguage("كم السعر")).toBe("ar"));
});

describe("speech cleanup", () => {
  test("removes markdown, links and emoji", () => {
    expect(cleanForSpeech("**Hi** 👋 [WhatsApp](https://wa.me/1)")).toBe("Hi WhatsApp");
  });
  test("reads bullets as pauses and taka naturally", () => {
    expect(cleanForSpeech("Charges:\n- Dhaka ৳80\n- Outside ৳130")).toBe("Charges: Dhaka 80 taka, Outside 130 taka");
  });
  test("splits run-on sentences", () => {
    const long = Array.from({ length: 30 }, (_, i) => `item ${i}`).join(", ");
    expect(cleanForSpeech(long, 60).split(". ").length).toBeGreaterThan(2);
  });
});
