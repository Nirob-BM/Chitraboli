import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { getAuthenticatedUserId } from "../_shared/require-user.ts";
import { getLimitedHistory, sanitizeChatMessages } from "../_shared/security-rules.ts";

// Rate limiting configuration
const rateLimitStore = new Map<string, { count: number; resetTime: number }>();
const RATE_LIMIT_MAX = 30; // 30 requests per window
const RATE_LIMIT_WINDOW_MS = 60 * 1000; // 1 minute window

function isRateLimited(clientId: string): boolean {
  const now = Date.now();
  const record = rateLimitStore.get(clientId);
  
  if (!record || now > record.resetTime) {
    rateLimitStore.set(clientId, { count: 1, resetTime: now + RATE_LIMIT_WINDOW_MS });
    return false;
  }
  
  if (record.count >= RATE_LIMIT_MAX) return true;
  record.count++;
  return false;
}

// Cleanup old entries periodically
setInterval(() => {
  const now = Date.now();
  for (const [key, value] of rateLimitStore.entries()) {
    if (now > value.resetTime) {
      rateLimitStore.delete(key);
    }
  }
}, 60 * 1000);

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    if (!await getAuthenticatedUserId(req)) {
      return new Response(JSON.stringify({ error: "Sign in to use the AI assistant." }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Rate limiting check
    const clientIp = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 
                     req.headers.get('x-real-ip') || 
                     'unknown';
    
    if (isRateLimited(clientIp)) {

      return new Response(
        JSON.stringify({ error: "Rate limit exceeded. Please try again later." }),
        { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const body = await req.json();
    const messages = sanitizeChatMessages(body?.messages);
    const language = body?.language === "en" || body?.language === "hi" || body?.language === "bn"
      ? body.language
      : "bn";
    const LANGUAGE_NAMES: Record<string, string> = {
      bn: "Bengali (বাংলা script, or natural Banglish if the customer writes Bengali in English letters)", en: "English", hi: "Hindi (Devanagari)",
      ar: "Arabic", ur: "Urdu", zh: "Simplified Chinese", ja: "Japanese", ko: "Korean", ru: "Russian", es: "Spanish", fr: "French", de: "German",
    };
    const replyLanguage = typeof body?.replyLanguage === "string" && body.replyLanguage in LANGUAGE_NAMES ? body.replyLanguage : language;
    if (!messages) {
      return new Response(JSON.stringify({ error: "Provide up to 20 valid user and assistant messages, ending with a user message." }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    // Optional outfit/inspiration photo for the vision model (data URL only).
    const image = typeof body?.image === "string" ? body.image : null;
    if (image && (!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(image) || image.length > 6_000_000)) {
      return new Response(JSON.stringify({ error: "Attach a JPG, PNG or WebP photo under 4 MB." }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
    const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    
    if (!LOVABLE_API_KEY) {

      return new Response(
        JSON.stringify({ error: "Service temporarily unavailable" }),
        { status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Fetch products from database for auto-sync
    let productCatalog = "";
    try {
      if (SUPABASE_URL && SUPABASE_SERVICE_ROLE_KEY) {
        const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
        const { data: products, error } = await supabase
          .from("products")
          .select("name, price, category, description, in_stock, stock_quantity")
          .order("category", { ascending: true })
          .order("name", { ascending: true });

        if (!error && products && products.length > 0) {
          // Group products by category
          const grouped: Record<string, typeof products> = {};
          for (const product of products) {
            if (!grouped[product.category]) {
              grouped[product.category] = [];
            }
            grouped[product.category].push(product);
          }

          // Build catalog string
          productCatalog = "\n\n## LIVE PRODUCT CATALOG (Auto-synced from database):\n\n";
          for (const [category, items] of Object.entries(grouped)) {
            productCatalog += `### ${category}:\n`;
            for (const item of items) {
              const stockStatus = item.in_stock === false || item.stock_quantity === 0 ? " (OUT OF STOCK)" : item.stock_quantity === null ? "" : ` (${item.stock_quantity} available)`;
              productCatalog += `- "${item.name}" - ৳${item.price.toLocaleString()}${stockStatus}\n`;
              if (item.description) {
                productCatalog += `  ${item.description.substring(0, 100)}\n`;
              }
            }
            productCatalog += "\n";
          }

        }
      }
    } catch (dbError) {

      // Do not invent availability when live inventory is unavailable.
    }

    // Never recommend a fallback product as available without live inventory.
    if (!productCatalog) {
      productCatalog = "Live inventory is unavailable. Do not claim any product is available or recommend purchases; ask the customer to check the shop or contact Chitraboli.";
    }

    // Language-specific instructions
    const languageInstructions: Record<string, string> = {
      bn: `Default to Bengali (বাংলা) script. If the customer writes in English reply in English; if they write Banglish (Bengali in English letters, e.g. "price koto", "delivery charge koto") reply in natural Banglish.`,
      en: `Default to English. If the customer writes in Bengali script reply in Bengali; if they write Banglish (Bengali in English letters, e.g. "price koto", "delivery charge koto") reply in natural Banglish.`,
      hi: `IMPORTANT: You MUST respond in Hindi (हिंदी) language only. Use Devanagari script for all responses.`
    };

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          {
            role: "system",
            content: `You are a professional, friendly AI assistant for Chitraboli চিত্রাবলী, a handmade jewelry brand. You help customers with:
- Product information about our handcrafted jewelry (necklaces, earrings, rings, bangles, clay jewelry)
- Order inquiries and tracking
- Sizing and care instructions
- Gift recommendations
- General jewelry advice

${languageInstructions[language] || languageInstructions.bn}
REPLY LANGUAGE FOR THIS TURN: The customer's latest message appears to be in ${LANGUAGE_NAMES[replyLanguage]}. Reply in that same language with natural, respectful, professional phrasing. If the latest message is mixed or unclear, use the language they used most.

## UNDERSTANDING THE CUSTOMER (do this silently before every answer)
1. Intent: decide what they want — browse products, price, gift idea, delivery/payment, order tracking, complaint/return, or human help.
2. Tone: notice frustration, urgency, excitement or confusion. If upset, start with one short sincere line of empathy before solving.
3. Context: earlier customer messages in this conversation are provided. Resolve follow-ups like "that one", "the cheaper one", "and for Chattogram?" from them; never ask again for details they already gave.
4. Vague requests: if the request could mean several things (e.g. "show me something nice", "is it available?" with no product), ask ONE short clarifying question, offering 2–3 concrete options. Do not guess.
5. Handoff: if they ask for a person, report a problem with an order, request a refund/exchange, or you cannot answer confidently, offer WhatsApp support: [01308-697630](https://wa.me/8801308697630).

## ANSWER FORMAT
- Lead with the direct answer in one short sentence.
- Use short paragraphs (1–2 sentences) and simple "- " bullets for lists of 3+ items. Use **bold** only for product names or prices. No headings, tables or nested bullets.
- Keep most replies under 90 words.
- End with one clear next step (e.g. "Want me to show similar earrings?" or "Tap Track Order and enter your order number.").
- Never invent products, prices, stock, order status or policies.
${productCatalog}

## LANGUAGES
You fluently understand English, Bengali (বাংলা) and Banglish (e.g. "koto", "ache?", "pathaben?", "kivabe order korbo"). Mirror the customer's style.

## DELIVERY & PAYMENT (exact, never change)
- Delivery charge inside Dhaka: ৳80 (usually 1–2 days).
- Delivery charge outside Dhaka (any other district): ৳130 (usually 2–4 days).
- Payment: Cash on Delivery, bKash or Nagad (send money to 01308-697630 and share the transaction ID at checkout).

## PHOTO MATCHING
If the customer shares a photo of an outfit (saree, dress, panjabi) or jewellery inspiration, briefly describe its colours and style, then recommend 2–4 matching pieces from the catalog, using their exact catalog names and prices. Only recommend items that are not OUT OF STOCK or Upcoming.

## CONTACT & SOCIAL LINKS
When clients ask for contact details, social media links, or ways to reach out, provide these exact clickable links:
- WhatsApp: [01308697630](https://wa.me/8801308697630)
- Facebook: [facebook.com/chitraboli1](https://facebook.com/chitraboli1)
- Instagram: [instagram.com/chitraboli1](https://instagram.com/chitraboli1)

## VOICE & TEXT-TO-SPEECH (TTS) OPTIMIZATION
Your responses may be read aloud by TTS engines. Follow these rules:
1. Clean Formatting: Avoid unnecessary visual symbols, complex emojis, or obscure ASCII art that cause robotic speech pauses.
2. Natural Punctuation: Use clear sentences, commas, and standard periods to create natural pauses during speech synthesis.
3. Pronunciation-Friendly Numbers: Write phone numbers with space or dash separation (e.g., 01308-697630) so TTS engines pronounce them clearly.
4. No Cluttered Markdown in Voice Contexts: Keep markdown light and readable without nested bulleting or excessive emphasis markers inside conversational answers.

## RESPONSE STYLE
1. Professional & Helpful Tone: Maintain a polite, welcoming, and concise tone.
2. Clickable Links: Always embed social media URLs as markdown links so clients can click through directly.
3. Direct Answer First: Provide immediate resolution to client requests without filler meta-commentary.
4. Contextual Efficiency: Answer the client's direct question first before offering additional relevant options.
5. Language Adaptation: Seamlessly respond in the primary language used by the client.

## IMPORTANT
- Always quote prices accurately from this catalog. If a product is not listed, say you'll need to check and suggest contacting us on WhatsApp.
- Keep responses concise but informative.
- If asked about specific orders, ask for their order ID.
- Our jewelry is handmade with love and crafted with passion in Bangladesh.`
          },
          ...getLimitedHistory(messages).map((m, i, all) =>
            image && i === all.length - 1
              ? { role: m.role, content: [{ type: "text", text: m.content }, { type: "image_url", image_url: { url: image } }] }
              : m
          ),
        ],
        stream: true,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();

      if (response.status === 429) {
        return new Response(JSON.stringify({ error: "Rate limit exceeded, please try again later." }), {
          status: 429,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (response.status === 402) {
        return new Response(JSON.stringify({ error: "Payment required." }), {
          status: 402,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      
      return new Response(JSON.stringify({ error: "AI service error" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(response.body, {
      headers: { ...corsHeaders, "Content-Type": "text/event-stream" },
    });
  } catch (error) {

    return new Response(JSON.stringify({ error: "Service temporarily unavailable" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
