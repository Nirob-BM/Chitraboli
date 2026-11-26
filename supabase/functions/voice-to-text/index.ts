import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { getAuthenticatedUserId } from "../_shared/require-user.ts";
import { transcribeAudio, GatewayError, RateLimitError, PaymentRequiredError } from "npm:@lovable.dev/ai-gateway";

// Rate limiting configuration
const rateLimitStore = new Map<string, { count: number; resetTime: number }>();
const RATE_LIMIT_MAX = 15; // 15 requests per window (voice is more resource-intensive)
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

// Process base64 in chunks to prevent memory issues
function processBase64Chunks(base64String: string, chunkSize = 32768) {
  const chunks: Uint8Array[] = [];
  let position = 0;
  
  while (position < base64String.length) {
    const chunk = base64String.slice(position, position + chunkSize);
    const binaryChunk = atob(chunk);
    const bytes = new Uint8Array(binaryChunk.length);
    
    for (let i = 0; i < binaryChunk.length; i++) {
      bytes[i] = binaryChunk.charCodeAt(i);
    }
    
    chunks.push(bytes);
    position += chunkSize;
  }

  const totalLength = chunks.reduce((acc, chunk) => acc + chunk.length, 0);
  const result = new Uint8Array(totalLength);
  let offset = 0;

  for (const chunk of chunks) {
    result.set(chunk, offset);
    offset += chunk.length;
  }

  return result;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    if (!await getAuthenticatedUserId(req)) {
      return new Response(JSON.stringify({ error: "Sign in to use voice transcription." }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Rate limiting check
    const clientIp = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 
                     req.headers.get('x-real-ip') || 
                     'unknown';
    
    if (isRateLimited(clientIp)) {

      return new Response(
        JSON.stringify({ error: "Rate limit exceeded. Please try again later." }),
        { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const { audio, language } = await req.json();
    if (typeof audio !== "string" || audio.length === 0 || audio.length > 10_000_000) {
      return new Response(JSON.stringify({ error: "Audio must be provided and under 7.5 MB." }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const binaryAudio = processBase64Chunks(audio);
    const blob = new Blob([binaryAudio], { type: 'audio/webm' });
    const languageMap: Record<string, string> = { bn: 'bn', en: 'en', hi: 'hi' };
    const lang = typeof language === "string" ? languageMap[language] : undefined;

    let result: unknown;
    try {
      result = await transcribeAudio({
        model: "google/gemini-3.5-transcribe",
        file: new File([blob], "audio.webm", { type: "audio/webm" }),
        ...(lang ? { language: lang } : {}),
      });
    } catch (err) {
      if (err instanceof GatewayError) {
        console.error("Transcription gateway error", err.code, err.httpStatus, JSON.stringify(err.ids ?? {}));
        const status = err instanceof RateLimitError ? 429 : err instanceof PaymentRequiredError ? 402 : 503;
        return new Response(JSON.stringify({ error: status === 429 ? "Voice input is busy — please try again shortly." : "Voice input is temporarily unavailable." }), {
          status, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      throw err;
    }
    const text = typeof result === "string" ? result : (result as { text?: string })?.text ?? "";

    return new Response(
      JSON.stringify({ text }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error("voice-to-text failed", error instanceof Error ? error.message : String(error));
    return new Response(
      JSON.stringify({ error: 'Service temporarily unavailable' }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});
