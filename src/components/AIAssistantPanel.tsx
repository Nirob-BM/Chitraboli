import { useState, useRef, useEffect, useCallback } from "react";
import { X, Send, Bot, User, Loader2, Globe, Mic, MicOff, Volume2, VolumeX, Paperclip, MessageCircle, Square, RotateCcw } from "lucide-react";
import { cleanForSpeech, detectLanguage, SPEECH_LOCALE, type ChatLanguage } from "@/lib/voiceText";
import { safeStorage } from "@/lib/safeStorage";
import { useProducts } from "@/hooks/useProducts";
import { ChatProductCards } from "./ChatProductCards";
import {
  BUDGETS, POPULAR_DISTRICTS, buildWhatsAppHandoff, estimateDelivery, findGifts, isBuyable, productsMentioned,
  type BudgetId, type ChatProduct,
} from "@/lib/chatAssistant";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

interface Message {
  role: "user" | "assistant";
  content: string;
  image?: string;
  products?: ChatProduct[];
  widget?: "gift-recipient" | "gift-occasion" | "gift-budget" | "delivery";
}

type QuickAction = "products" | "gift" | "delivery";
interface QuickReply { label: string; message: string; action?: QuickAction }

const t = (lang: Language, en: string, bn: string) => (lang === "bn" ? bn : en);

const RECIPIENTS = [
  { id: "partner", en: "💑 Wife / Partner", bn: "💑 স্ত্রী / সঙ্গী" },
  { id: "mother", en: "👩 Mother", bn: "👩 মা" },
  { id: "friend", en: "👭 Friend / Sister", bn: "👭 বন্ধু / বোন" },
  { id: "myself", en: "✨ Myself", bn: "✨ নিজের জন্য" },
];
const OCCASIONS = [
  { id: "wedding", en: "💍 Wedding", bn: "💍 বিয়ে" },
  { id: "boishakh", en: "🌸 Pohela Boishakh", bn: "🌸 পহেলা বৈশাখ" },
  { id: "birthday", en: "🎂 Birthday", bn: "🎂 জন্মদিন" },
  { id: "eid", en: "🌙 Eid", bn: "🌙 ঈদ" },
];
const BUDGET_LABELS: Record<BudgetId, string> = {
  under500: "Under ৳500", "500to3000": "৳500 – ৳3,000", "3000to8000": "৳3,000 – ৳8,000", over8000: "৳8,000+",
};

const SESSION_KEY = "chitraboli-ai-session";

function renderInline(text: string, keyBase: string) {
  const parts: React.ReactNode[] = [];
  const re = /\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)|\*\*([^*]+)\*\*/g;
  let last = 0, m: RegExpExecArray | null, i = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) parts.push(text.slice(last, m.index));
    if (m[1]) parts.push(<a key={`${keyBase}-${i++}`} href={m[2]} target="_blank" rel="noopener noreferrer" className="text-gold underline underline-offset-2">{m[1]}</a>);
    else parts.push(<strong key={`${keyBase}-${i++}`} className="font-semibold">{m[3]}</strong>);
    last = re.lastIndex;
  }
  if (last < text.length) parts.push(text.slice(last));
  return parts;
}

/** Renders short paragraphs, bullets, bold and links without injecting HTML. */
function ChatText({ content }: { content: string }) {
  const blocks = content.split(/\n{2,}/);
  return (
    <div className="text-xs text-foreground space-y-1.5 leading-relaxed break-words">
      {blocks.map((block, bi) => {
        const lines = block.split("\n").filter((l) => l.trim());
        const bullets = lines.length > 0 && lines.every((l) => /^\s*(?:[-*•]|\d+[.)])\s+/.test(l));
        if (bullets) return (
          <ul key={bi} className="space-y-0.5 pl-1">
            {lines.map((l, li) => (
              <li key={li} className="flex gap-1.5"><span className="text-gold" aria-hidden="true">•</span><span>{renderInline(l.replace(/^\s*(?:[-*•]|\d+[.)])\s+/, ""), `${bi}-${li}`)}</span></li>
            ))}
          </ul>
        );
        return <p key={bi} className="whitespace-pre-wrap">{lines.map((l, li) => <span key={li}>{li > 0 && <br />}{renderInline(l.replace(/^#+\s*/, ""), `${bi}-${li}`)}</span>)}</p>;
      })}
    </div>
  );
}

async function shrinkImage(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((res, rej) => {
      const el = new Image(); el.onload = () => res(el); el.onerror = rej; el.src = url;
    });
    const scale = Math.min(1, 1024 / Math.max(img.width, img.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(img.width * scale); canvas.height = Math.round(img.height * scale);
    canvas.getContext("2d")?.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.82);
  } finally { URL.revokeObjectURL(url); }
}

type Language = "bn" | "en" | "hi";

const languageConfig = {
  bn: {
    name: "বাংলা",
    flag: "🇧🇩",
    welcome: "হ্যালো! 👋 চিত্রাবলীতে স্বাগতম! আমি আপনার AI সহায়ক। আজ আমি আপনাকে কীভাবে সাহায্য করতে পারি?",
    placeholder: "আপনার বার্তা লিখুন...",
    online: "অনলাইন",
    listening: "শুনছি...",
    processing: "প্রক্রিয়াকরণ...",
    speaking: "বলছি..."
  },
  en: {
    name: "English",
    flag: "🇬🇧",
    welcome: "Hello! 👋 Welcome to Chitraboli চিত্রাবলী! I'm your AI assistant. How can I help you today?",
    placeholder: "Type your message...",
    online: "Online",
    listening: "Listening...",
    processing: "Processing...",
    speaking: "Speaking..."
  },
  hi: {
    name: "हिंदी",
    flag: "🇮🇳",
    welcome: "नमस्ते! 👋 चित्राबोली में आपका स्वागत है! मैं आपका AI सहायक हूं। आज मैं आपकी कैसे मदद कर सकता हूं?",
    placeholder: "अपना संदेश लिखें...",
    online: "ऑनलाइन",
    listening: "सुन रहा हूं...",
    processing: "प्रोसेसिंग...",
    speaking: "बोल रहा हूं..."
  }
};

const quickReplies: Record<Language, QuickReply[]> = {
  bn: [
    { label: "📦 পণ্য দেখুন", message: "আপনার জনপ্রিয় পণ্যগুলো দেখান", action: "products" },
    { label: "🎁 গিফট ও অনুষ্ঠান", message: "🎁 Gift & Occasion Finder", action: "gift" },
    { label: "🚚 ডেলিভারি ও COD", message: "🚚 Delivery & COD Info", action: "delivery" },
    { label: "🔍 অর্ডার ট্র্যাক", message: "আমি আমার অর্ডার ট্র্যাক করতে চাই" },
    { label: "📞 যোগাযোগ", message: "আপনাদের সাথে কিভাবে যোগাযোগ করব?" },
    { label: "💳 পেমেন্ট", message: "কি কি পেমেন্ট অপশন আছে?" }
  ],
  en: [
    { label: "📦 Show Products", message: "Show me your popular products", action: "products" },
    { label: "🎁 Gift & Occasion Finder", message: "🎁 Gift & Occasion Finder", action: "gift" },
    { label: "🚚 Delivery & COD Info", message: "🚚 Delivery & COD Info", action: "delivery" },
    { label: "🔍 Track Order", message: "I want to track my order" },
    { label: "📞 Contact Us", message: "How can I contact you?" },
    { label: "💳 Payment", message: "What payment options do you have?" }
  ],
  hi: [
    { label: "📦 उत्पाद देखें", message: "अपने लोकप्रिय उत्पाद दिखाएं", action: "products" },
    { label: "🎁 Gift & Occasion Finder", message: "🎁 Gift & Occasion Finder", action: "gift" },
    { label: "🚚 Delivery & COD Info", message: "🚚 Delivery & COD Info", action: "delivery" },
    { label: "🔍 ऑर्डर ट्रैक", message: "मैं अपना ऑर्डर ट्रैक करना चाहता हूं" },
    { label: "📞 संपर्क", message: "आपसे कैसे संपर्क करें?" },
    { label: "💳 भुगतान", message: "आपके पास कौन से भुगतान विकल्प हैं?" }
  ]
};

interface AIAssistantPanelProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AIAssistantPanel = ({ isOpen, onClose }: AIAssistantPanelProps) => {
  const [language, setLanguage] = useState<Language>("bn");
  const [showLanguageMenu, setShowLanguageMenu] = useState(false);
  const [messages, setMessages] = useState<Message[]>(() => {
    try {
      const saved = JSON.parse(safeStorage.get(SESSION_KEY, true) || "null");
      if (Array.isArray(saved) && saved.length) return saved as Message[];
    } catch { /* start fresh */ }
    return [{ role: "assistant", content: languageConfig.bn.welcome }];
  });
  const [autoSpeak, setAutoSpeak] = useState(() => safeStorage.get("chitraboli-ai-voice") === "on");
  const [voiceSupported] = useState(() => typeof window !== "undefined" && ("speechSynthesis" in window || typeof Audio !== "undefined"));
  const [micSupported] = useState(() => typeof navigator !== "undefined" && !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== "undefined");
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [isProcessingVoice, setIsProcessingVoice] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [speakingIndex, setSpeakingIndex] = useState<number | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  // Cache TTS audio URLs by content hash to avoid repeated API calls
  const ttsCache = useRef<Map<string, string>>(new Map());
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [pendingImage, setPendingImage] = useState<string | null>(null);
  const [gift, setGift] = useState<{ recipient?: string; occasion?: string }>({});
  const [districtInput, setDistrictInput] = useState("");
  const { products } = useProducts();
  const catalog = products as unknown as ChatProduct[];

  useEffect(() => {
    // Keep this tab's conversation (without photos) so follow-ups survive page changes.
    const slim = messages.slice(-30).map(({ image: _image, ...rest }) => rest);
    safeStorage.set(SESSION_KEY, JSON.stringify(slim), true);
  }, [messages]);

  const toggleAutoSpeak = () => {
    setAutoSpeak((on) => {
      const next = !on;
      safeStorage.set("chitraboli-ai-voice", next ? "on" : "off");
      if (!next) stopSpeaking();
      toast.success(next ? t(language, "Voice replies on", "ভয়েস উত্তর চালু") : t(language, "Voice replies muted", "ভয়েস উত্তর বন্ধ"));
      return next;
    });
  };

  const stopSpeaking = () => {
    audioRef.current?.pause();
    audioRef.current = null;
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    setIsSpeaking(false);
    setSpeakingIndex(null);
  };

  const resetConversation = () => {
    stopSpeaking();
    setGift({});
    setMessages([{ role: "assistant", content: languageConfig[language].welcome }]);
  };

  const push = (...m: Message[]) => setMessages((prev) => [...prev, ...m]);

  const runQuickAction = (reply: QuickReply) => {
    if (reply.action === "products") {
      const picks = catalog.filter(isBuyable).slice(0, 8);
      push({ role: "user", content: reply.label }, {
        role: "assistant",
        content: picks.length ? t(language, "Here are some of our favourite pieces — swipe to see more:", "আমাদের জনপ্রিয় কিছু গয়না — আরও দেখতে সোয়াইপ করুন:") : t(language, "Our collection is loading, please try again in a moment.", "কালেকশন লোড হচ্ছে, একটু পরে আবার চেষ্টা করুন।"),
        products: picks,
      });
    } else if (reply.action === "gift") {
      setGift({});
      push({ role: "user", content: reply.label }, { role: "assistant", content: t(language, "Lovely! Step 1 of 3 — who is the gift for?", "দারুণ! ধাপ ১/৩ — উপহারটি কার জন্য?"), widget: "gift-recipient" });
    } else if (reply.action === "delivery") {
      push({ role: "user", content: reply.label }, { role: "assistant", content: t(language, "Pick or type your district to see delivery time and charge:", "ডেলিভারির সময় ও চার্জ জানতে আপনার জেলা বেছে নিন বা লিখুন:"), widget: "delivery" });
    } else {
      sendMessage(reply.message);
    }
  };

  const chooseRecipient = (id: string, label: string) => {
    setGift({ recipient: id });
    push({ role: "user", content: label }, { role: "assistant", content: t(language, "Step 2 of 3 — what's the occasion?", "ধাপ ২/৩ — কোন অনুষ্ঠানের জন্য?"), widget: "gift-occasion" });
  };
  const chooseOccasion = (id: string, label: string) => {
    setGift((g) => ({ ...g, occasion: id }));
    push({ role: "user", content: label }, { role: "assistant", content: t(language, "Step 3 of 3 — what's your budget?", "ধাপ ৩/৩ — আপনার বাজেট কত?"), widget: "gift-budget" });
  };
  const chooseBudget = (id: BudgetId) => {
    const { items, exact } = findGifts(catalog, gift.recipient ?? "myself", gift.occasion ?? "birthday", id);
    push({ role: "user", content: BUDGET_LABELS[id] }, {
      role: "assistant",
      content: !items.length
        ? t(language, "I couldn't find a match right now — tap 'Talk to Human' and we'll help you choose.", "এখন মিল পাওয়া যায়নি — 'Talk to Human' চাপুন, আমরা সাহায্য করব।")
        : exact
        ? t(language, "Here are gift ideas that fit perfectly:", "আপনার জন্য মানানসই উপহার:")
        : t(language, "Nothing in that exact range right now, so here are the closest picks:", "ঠিক এই বাজেটে এখন কিছু নেই, কাছাকাছি কিছু পছন্দ:"),
      products: items,
    });
    setGift({});
  };
  const chooseDistrict = (raw: string) => {
    const est = estimateDelivery(raw);
    if (!est) { toast.error(t(language, "Please enter a district name.", "জেলার নাম লিখুন।")); return; }
    setDistrictInput("");
    const area = est.insideDhaka ? t(language, "inside Dhaka", "ঢাকার ভিতরে") : t(language, "outside Dhaka", "ঢাকার বাইরে");
    push({ role: "user", content: est.district }, {
      role: "assistant",
      content: t(language,
        `🚚 ${est.district} (${area})\n• Delivery charge: ৳${est.charge}\n• Estimated time: ${est.days} days\n\n💳 Payment options:\n• Cash on Delivery — pay when it arrives\n• bKash / Nagad — send money to 01308-697630 and enter the transaction ID at checkout`,
        `🚚 ${est.district} (${area})\n• ডেলিভারি চার্জ: ৳${est.charge}\n• আনুমানিক সময়: ${est.days} দিন\n\n💳 পেমেন্ট:\n• ক্যাশ অন ডেলিভারি — হাতে পেয়ে টাকা দিন\n• বিকাশ / নগদ — 01308-697630 নম্বরে সেন্ড মানি করে চেকআউটে ট্রানজেকশন আইডি দিন`),
    });
  };

  const onPickImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size > 10 * 1024 * 1024) {
      toast.error(t(language, "Please choose a JPG, PNG or WebP photo under 10 MB.", "১০ MB-এর কম JPG, PNG বা WebP ছবি দিন।"));
      return;
    }
    try { setPendingImage(await shrinkImage(file)); }
    catch { toast.error(t(language, "Couldn't read that photo.", "ছবিটি পড়া যায়নি।")); }
  };

  const handleLanguageChange = (lang: Language) => {
    setLanguage(lang);
    setShowLanguageMenu(false);
    setMessages([{
      role: "assistant",
      content: languageConfig[lang].welcome
    }]);
  };

  useEffect(() => {
    // Only auto-scroll within the chat container, never the whole window.
    const el = messagesEndRef.current;
    if (!el) return;
    const scrollParent = el.closest('[data-radix-scroll-area-viewport], .overflow-y-auto, .overflow-auto') as HTMLElement | null;
    if (scrollParent) {
      scrollParent.scrollTop = scrollParent.scrollHeight;
    }
  }, [messages]);

  // Cleanup audio on unmount
  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      // Revoke cached audio URLs
      ttsCache.current.forEach((url) => URL.revokeObjectURL(url));
      ttsCache.current.clear();
    };
  }, []);

  const sendMessage = async (messageText?: string) => {
    const image = pendingImage;
    const textToSend = messageText || input.trim() || (image ? t(language, "Please suggest Chitraboli jewellery that matches this outfit.", "এই পোশাকের সাথে মানানসই চিত্রাবলীর গয়না সাজেস্ট করুন।") : "");
    if (!textToSend || isLoading) return;

    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.access_token) {
      toast.error("Sign in to use the AI assistant.", {
        action: { label: "Sign in", onClick: () => window.location.assign("/auth") },
      });
      return;
    }
    
    const userMessage: Message = {
      role: "user",
      content: textToSend,
      ...(image ? { image } : {})
    };
    setPendingImage(null);
    setMessages(prev => [...prev, userMessage]);
    setInput("");
    setIsLoading(true);
    let assistantContent = "";
    
    try {
      const response = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/ai-chat`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`
        },
        body: JSON.stringify({
          language,
          replyLanguage: detectLanguage(textToSend, language as ChatLanguage),
          messages: [...messages, userMessage].filter(m => m.role === "user").slice(-10).map(m => ({
            role: m.role,
            content: m.content
          })),
          ...(image ? { image } : {})
        })
      });
      
      if (!response.ok) {
        const status = response.status;
        throw new Error(status === 429 ? "busy" : status === 402 ? "credits" : "failed");
      }
      
      const reader = response.body?.getReader();
      const decoder = new TextDecoder();
      if (!reader) throw new Error("No reader");
      
      setMessages(prev => [...prev, {
        role: "assistant",
        content: ""
      }]);
      
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunk = decoder.decode(value, { stream: true });
        const lines = chunk.split("\n");
        
        for (const line of lines) {
          if (line.startsWith("data: ")) {
            const data = line.slice(6).trim();
            if (data === "[DONE]") continue;
            try {
              const parsed = JSON.parse(data);
              const content = parsed.choices?.[0]?.delta?.content;
              if (content) {
                assistantContent += content;
                setMessages(prev => {
                  const newMessages = [...prev];
                  newMessages[newMessages.length - 1] = {
                    role: "assistant",
                    content: assistantContent
                  };
                  return newMessages;
                });
              }
            } catch {
              // Skip invalid JSON
            }
          }
        }
      }
      if (autoSpeak && assistantContent.trim()) {
        const idx = messages.length + 1;
        void speakText(assistantContent, idx, true);
      }
      const matches = productsMentioned(assistantContent, catalog);
      if (matches.length) {
        setMessages(prev => {
          const next = [...prev];
          next[next.length - 1] = { ...next[next.length - 1], products: matches };
          return next;
        });
      }
    } catch (error) {
      const kind = error instanceof Error ? error.message : "failed";
      if (kind === "busy") toast.error(t(language, "Many people are chatting right now — please wait a minute and try again.", "এখন অনেকে চ্যাট করছেন — এক মিনিট পরে আবার চেষ্টা করুন।"));
      setMessages(prev => [...prev.filter((m, i) => !(i === prev.length - 1 && m.role === "assistant" && !m.content)), {
        role: "assistant",
        content: language === "bn" 
          ? "দুঃখিত, এখন সাড়া দিতে সমস্যা হচ্ছে। অনুগ্রহ করে আবার চেষ্টা করুন বা WhatsApp-এ যোগাযোগ করুন।"
          : language === "hi"
          ? "क्षमा करें, अभी जवाब देने में समस्या हो रही है। कृपया पुनः प्रयास करें या WhatsApp पर संपर्क करें।"
          : "I apologize, but I'm having trouble responding right now. Please try again or contact us via WhatsApp."
      }]);
    } finally {
      setIsLoading(false);
    }
  };

  const startRecording = useCallback(async () => {
    if (!micSupported) {
      toast.error(t(language, "Voice input isn't available in this browser — please type your message.", "এই ব্রাউজারে ভয়েস ইনপুট নেই — অনুগ্রহ করে লিখে পাঠান।"));
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ 
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true
        } 
      });
      
      const mediaRecorder = new MediaRecorder(stream, { mimeType: 'audio/webm' });
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];
      
      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };
      
      mediaRecorder.onstop = async () => {
        stream.getTracks().forEach(track => track.stop());
        
        if (audioChunksRef.current.length === 0) return;
        
        setIsProcessingVoice(true);
        
        try {
          const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
          
          // Convert to base64
          const reader = new FileReader();
          reader.readAsDataURL(audioBlob);
          
          reader.onloadend = async () => {
            const base64Audio = (reader.result as string).split(',')[1];
            
            try {
              const { data: { session } } = await supabase.auth.getSession();
              if (!session?.access_token) {
                toast.error("Sign in to use voice input.", {
                  action: { label: "Sign in", onClick: () => window.location.assign("/auth") },
                });
                return;
              }
              const response = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/voice-to-text`, {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  Authorization: `Bearer ${session.access_token}`
                },
                body: JSON.stringify({ audio: base64Audio, language })
              });
              
              if (!response.ok) {
                throw new Error('Failed to transcribe audio');
              }
              
              const { text, error } = await response.json();
              
              if (error) {
                throw new Error(error);
              }
              
              if (text && text.trim()) {
                setInput(text);
                // Auto-send the transcribed message
                await sendMessage(text);
              } else {
                toast.error(language === "bn" ? "কোনো কথা বোঝা যায়নি" : language === "hi" ? "कोई बात समझ नहीं आई" : "Could not understand speech");
              }
            } catch (error) {

              toast.error(language === "bn" ? "ভয়েস প্রসেস করতে সমস্যা" : language === "hi" ? "आवाज प्रोसेस करने में समस्या" : "Failed to process voice");
            } finally {
              setIsProcessingVoice(false);
            }
          };
        } catch (error) {

          setIsProcessingVoice(false);
          toast.error("Failed to process audio");
        }
      };
      
      mediaRecorder.start();
      setIsRecording(true);
      
    } catch (error) {

      toast.error(t(language, "Microphone access was blocked. You can keep chatting by typing, or allow the microphone in your browser settings.", "মাইক্রোফোন অনুমতি পাওয়া যায়নি। লিখে চ্যাট চালিয়ে যান, অথবা ব্রাউজার সেটিংসে মাইক্রোফোন চালু করুন।"));
    }
  }, [language, micSupported]);

  const stopRecording = useCallback(() => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
  }, [isRecording]);

  const toggleRecording = () => {
    if (isRecording) {
      stopRecording();
    } else {
      startRecording();
    }
  };

  const speakWithBrowserTTS = (text: string) => {
    if (!('speechSynthesis' in window)) {
      toast.error(language === "bn" ? "এই ব্রাউজারে TTS সাপোর্ট নেই" : language === "hi" ? "इस ब्राउज़र में TTS सपोर्ट नहीं है" : "TTS is not supported in this browser");
      return;
    }

    // Cancel any previous speech
    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    const locale = SPEECH_LOCALE[detectLanguage(text, language as ChatLanguage)];
    utterance.lang = locale;
    const voice = window.speechSynthesis.getVoices().find((v) => v.lang.toLowerCase().startsWith(locale.slice(0, 2)));
    if (voice) utterance.voice = voice;
    utterance.rate = 0.95;

    utterance.onend = () => {
      setIsSpeaking(false);
      setSpeakingIndex(null);
    };

    utterance.onerror = () => {
      setIsSpeaking(false);
      setSpeakingIndex(null);
      toast.error(language === "bn" ? "স্পিচ চালাতে সমস্যা" : language === "hi" ? "स्पीच चलाने में समस्या" : "Failed to play speech");
    };

    window.speechSynthesis.speak(utterance);
  };

  const speakText = async (rawText: string, messageIndex: number, auto = false) => {
    const text = cleanForSpeech(rawText);
    if (!text) return;
    // Stop any currently playing audio
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }

    // Stop any currently speaking browser TTS
    if ('speechSynthesis' in window && window.speechSynthesis.speaking) {
      window.speechSynthesis.cancel();
    }

    // If clicking the same message that's speaking, stop it
    if (!auto && speakingIndex === messageIndex && isSpeaking) {
      setIsSpeaking(false);
      setSpeakingIndex(null);
      return;
    }

    // Create a cache key from text + language
    const cacheKey = `${language}:${text}`;
    const cachedUrl = ttsCache.current.get(cacheKey);

    // Helper to play audio from a URL
    const playFromUrl = (audioUrl: string, revokeOnEnd: boolean) => {
      const audio = new Audio(audioUrl);
      audioRef.current = audio;

      audio.onended = () => {
        setIsSpeaking(false);
        setSpeakingIndex(null);
        audioRef.current = null;
        if (revokeOnEnd) {
          URL.revokeObjectURL(audioUrl);
        }
      };

      audio.onerror = () => {
        setIsSpeaking(false);
        setSpeakingIndex(null);
        audioRef.current = null;
        if (revokeOnEnd) {
          URL.revokeObjectURL(audioUrl);
        }
        toast.error(language === "bn" ? "অডিও প্লে করতে সমস্যা" : language === "hi" ? "ऑडियो चलाने में समस्या" : "Failed to play audio");
      };

      audio.play().catch(() => {
        // Autoplay can be blocked; fall back quietly to the built-in voice.
        audioRef.current = null;
        speakWithBrowserTTS(text);
      });
    };

    // If cached, play directly
    if (cachedUrl) {
      setIsSpeaking(true);
      setSpeakingIndex(messageIndex);
      playFromUrl(cachedUrl, false);
      return;
    }

    try {
      setIsSpeaking(true);
      setSpeakingIndex(messageIndex);

      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) {
        speakWithBrowserTTS(text);
        return;
      }

      const response = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/elevenlabs-tts`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`
        },
        body: JSON.stringify({ text, language })
      });

      const contentType = response.headers.get('content-type') || '';

      // ElevenLabs may return JSON (even with HTTP 200) when Free Tier is blocked.
      if (contentType.includes('application/json')) {
        let err: any = null;
        try {
          err = await response.json();
        } catch {
          // ignore
        }

        const msg = (err?.error as string | undefined) || (language === "bn" ? "ভয়েস সার্ভিস সাময়িকভাবে উপলব্ধ নয়" : language === "hi" ? "वॉयस सेवा अभी उपलब्ध नहीं है" : "Voice service is temporarily unavailable");
        const code = err?.code as string | undefined;

        const isUnusualActivity =
          code === 'detected_unusual_activity' ||
          (typeof msg === 'string' && msg.toLowerCase().includes('unusual activity'));

        if (isUnusualActivity) {
          toast.error(
            language === "bn"
              ? "ElevenLabs ফ্রি টিয়ার ব্লক হয়েছে (VPN/প্ল্যান সমস্যা)। বেসিক ভয়েস ব্যবহার করা হচ্ছে।"
              : language === "hi"
              ? "ElevenLabs फ्री टियर ब्लॉक है (VPN/प्लान)। बेसिक वॉयस इस्तेमाल हो रहा है।"
              : "ElevenLabs Free Tier is blocked (VPN/plan). Using basic voice instead."
          );

          speakWithBrowserTTS(text);
          return;
        }

        throw new Error(msg);
      }

      if (!response.ok) {
        throw new Error(language === "bn" ? "ভয়েস সার্ভিস সাময়িকভাবে উপলব্ধ নয়" : language === "hi" ? "वॉयस सेवा अभी उपलब्ध नहीं है" : "Voice service is temporarily unavailable");
      }

      // Audio success path (binary response)
      const audioBlob = await response.blob();
      const audioUrl = URL.createObjectURL(audioBlob);

      // Cache the audio URL for future playback
      ttsCache.current.set(cacheKey, audioUrl);

      playFromUrl(audioUrl, false);
    } catch (error) {

      // Last-resort fallback for any other error
      setIsSpeaking(true);
      setSpeakingIndex(messageIndex);
      speakWithBrowserTTS(text);
    }
  };

  return (
    <>
      {/* Chat Window - floats above the launcher button, responsive and fully visible */}
      <div
        role="dialog"
        aria-label="Chitraboli AI chat"
        className={cn(
          "absolute bottom-full right-0 mb-3",
          "w-[calc(100vw-2rem)] max-w-[400px]",
          // Fit the visible screen (dvh shrinks with mobile toolbars/keyboard), leaving room for the launcher.
          "h-[calc(100vh-6.5rem)] h-[calc(100dvh-6.5rem)] max-h-[560px] min-h-[280px]",
          "sm:h-[calc(100dvh-8rem)] sm:max-h-[540px]",
          "bg-card/95 backdrop-blur-xl rounded-2xl",
          "border border-purple-accent/30",
          "shadow-[0_0_40px_rgba(139,92,246,0.3)]",
          "flex flex-col overflow-hidden",
          "transition-all duration-300",
          isOpen ? "opacity-100 scale-100 translate-y-0" : "opacity-0 scale-95 translate-y-4 pointer-events-none"
        )}
      >
        {/* Header */}
        <div className="p-3 bg-gradient-to-r from-purple-accent/20 to-gold/10 border-b border-purple-accent/20">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-full bg-gradient-to-br from-purple-accent to-gold flex items-center justify-center">
                <Bot className="w-4 h-4 text-white" />
              </div>
              <div>
                <h3 className="font-display text-sm text-foreground">Chitraboli AI</h3>
                <p className="text-xs text-muted-foreground flex items-center gap-1.5" aria-live="polite">
                  <span className={cn("w-1.5 h-1.5 rounded-full animate-pulse", isRecording ? "bg-destructive" : isSpeaking ? "bg-gold" : isLoading || isProcessingVoice ? "bg-purple-accent" : "bg-primary")} />
                  <span key={isRecording ? "l" : isProcessingVoice ? "p" : isLoading ? "t" : isSpeaking ? "s" : "o"} className="animate-in fade-in duration-300">
                    {isRecording
                      ? languageConfig[language].listening
                      : isProcessingVoice
                      ? languageConfig[language].processing
                      : isLoading
                      ? t(language, "Thinking…", "ভাবছি…")
                      : isSpeaking
                      ? languageConfig[language].speaking
                      : languageConfig[language].online}
                  </span>
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <a
                href={buildWhatsAppHandoff(messages)}
                target="_blank"
                rel="noopener noreferrer"
                className="h-7 px-2 rounded-full border border-gold/30 bg-gold/10 hover:bg-gold/20 text-gold text-[11px] flex items-center gap-1 transition-colors"
                aria-label="Talk to a human on WhatsApp"
                title="Talk to Human (WhatsApp)"
              >
                <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="hidden sm:inline whitespace-nowrap">Talk to Human</span>
              </a>
              {voiceSupported && (
                <button
                  type="button"
                  onClick={toggleAutoSpeak}
                  className={cn("w-7 h-7 rounded-full flex items-center justify-center transition-colors", autoSpeak ? "bg-gold/20 text-gold" : "bg-muted/50 hover:bg-muted text-muted-foreground")}
                  aria-pressed={autoSpeak}
                  aria-label={autoSpeak ? "Mute voice replies" : "Read replies aloud"}
                  title={autoSpeak ? "Mute voice replies" : "Read replies aloud"}
                >
                  {autoSpeak ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                </button>
              )}
              <button
                type="button"
                onClick={resetConversation}
                className="w-7 h-7 rounded-full bg-muted/50 flex items-center justify-center hover:bg-muted transition-colors"
                aria-label="Start a new conversation"
                title="New conversation"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
              {/* Language Selector */}
              <div className="relative">
                <button
                  onClick={() => setShowLanguageMenu(!showLanguageMenu)}
                  className="w-7 h-7 rounded-full bg-muted/50 flex items-center justify-center hover:bg-muted transition-colors text-xs"
                  title="Change Language"
                  aria-label="Change Language"
                >
                  <Globe className="w-3.5 h-3.5" />
                </button>
                {showLanguageMenu && (
                  <div className="absolute right-0 top-full mt-1 bg-card border border-purple-accent/30 rounded-lg shadow-xl z-50 overflow-hidden min-w-[120px]">
                    {(Object.keys(languageConfig) as Language[]).map((lang) => (
                      <button
                        key={lang}
                        onClick={() => handleLanguageChange(lang)}
                        className={cn(
                          "w-full px-3 py-2 text-left text-xs flex items-center gap-2 hover:bg-muted/50 transition-colors",
                          language === lang && "bg-purple-accent/20 text-purple-accent"
                        )}
                      >
                        <span>{languageConfig[lang].flag}</span>
                        <span>{languageConfig[lang].name}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <button
                onClick={onClose}
                className="w-7 h-7 rounded-full bg-muted/50 flex items-center justify-center hover:bg-muted transition-colors"
                aria-label="Close AI Assistant"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {(isSpeaking || isRecording) && (
          <div className="px-3 py-1.5 flex items-center justify-between gap-2 bg-muted/40 border-b border-purple-accent/10 animate-in slide-in-from-top-2 fade-in duration-200" role="status">
            <span className="flex items-end gap-0.5 h-3" aria-hidden="true">
              {[0, 1, 2, 3].map((b) => (
                <span key={b} className={cn("w-0.5 rounded-full animate-bounce", isRecording ? "bg-destructive" : "bg-gold")} style={{ height: `${6 + (b % 2) * 6}px`, animationDelay: `${b * 120}ms` }} />
              ))}
            </span>
            <span className="text-[11px] text-muted-foreground flex-1">{isRecording ? t(language, "Listening — tap the mic to finish", "শুনছি — শেষ করতে মাইক চাপুন") : t(language, "Reading the reply aloud", "উত্তর পড়ে শোনাচ্ছি")}</span>
            <button type="button" onClick={isRecording ? stopRecording : stopSpeaking} className="h-6 px-2 rounded-full bg-card border border-border text-[11px] flex items-center gap-1 hover:bg-muted transition-colors">
              <Square className="w-2.5 h-2.5" aria-hidden="true" />{t(language, "Stop", "থামান")}
            </button>
          </div>
        )}

        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-3 space-y-3">
          {messages.map((message, index) => (
            <div key={index} className={cn("flex gap-2 animate-in fade-in slide-in-from-bottom-1 duration-300", message.role === "user" && "flex-row-reverse")}>
              <div className={cn(
                "w-7 h-7 rounded-full flex-shrink-0 flex items-center justify-center",
                message.role === "assistant" ? "bg-gradient-to-br from-purple-accent to-gold" : "bg-gold/20"
              )}>
                {message.role === "assistant" ? <Bot className="w-3.5 h-3.5 text-white" /> : <User className="w-3.5 h-3.5 text-gold" />}
              </div>
              <div className="flex flex-col gap-1 min-w-0 max-w-[82%]">
                <div className={cn(
                  "p-2.5 rounded-xl",
                  message.role === "assistant" ? "bg-muted/50 rounded-tl-sm" : "bg-gradient-to-r from-purple-accent/20 to-gold/20 rounded-tr-sm"
                )}>
                  {message.image && <img src={message.image} alt="Your uploaded photo" className="mb-1.5 max-h-40 rounded-lg object-cover" />}
                  {message.role === "assistant" ? <ChatText content={message.content} /> : <p className="text-xs text-foreground whitespace-pre-wrap break-words">{message.content}</p>}
                </div>
                {message.products && message.products.length > 0 && <ChatProductCards products={message.products} />}
                {message.widget && index === messages.length - 1 && !isLoading && (
                  <div className="flex flex-wrap gap-1.5">
                    {message.widget === "gift-recipient" && RECIPIENTS.map((o) => (
                      <button key={o.id} type="button" onClick={() => chooseRecipient(o.id, t(language, o.en, o.bn))} className="px-2.5 py-1.5 text-xs bg-gold/10 hover:bg-gold/20 border border-gold/30 rounded-full text-foreground">{t(language, o.en, o.bn)}</button>
                    ))}
                    {message.widget === "gift-occasion" && OCCASIONS.map((o) => (
                      <button key={o.id} type="button" onClick={() => chooseOccasion(o.id, t(language, o.en, o.bn))} className="px-2.5 py-1.5 text-xs bg-gold/10 hover:bg-gold/20 border border-gold/30 rounded-full text-foreground">{t(language, o.en, o.bn)}</button>
                    ))}
                    {message.widget === "gift-budget" && BUDGETS.map((b) => (
                      <button key={b.id} type="button" onClick={() => chooseBudget(b.id)} className="px-2.5 py-1.5 text-xs bg-gold/10 hover:bg-gold/20 border border-gold/30 rounded-full text-foreground">{BUDGET_LABELS[b.id]}</button>
                    ))}
                    {message.widget === "delivery" && (
                      <>
                        {POPULAR_DISTRICTS.map((d) => (
                          <button key={d} type="button" onClick={() => chooseDistrict(d)} className="px-2.5 py-1.5 text-xs bg-gold/10 hover:bg-gold/20 border border-gold/30 rounded-full text-foreground">{d}</button>
                        ))}
                        <form className="flex w-full gap-1.5 pt-1" onSubmit={(e) => { e.preventDefault(); chooseDistrict(districtInput); }}>
                          <input value={districtInput} onChange={(e) => setDistrictInput(e.target.value)} placeholder={t(language, "Other district…", "অন্য জেলা…")} aria-label="Your district" maxLength={40} className="flex-1 min-w-0 bg-muted/50 border border-gold/30 rounded-full px-3 py-1.5 text-xs focus:outline-none focus:border-gold" />
                          <button type="submit" className="px-3 py-1.5 text-xs rounded-full bg-gradient-to-r from-purple-accent to-gold text-primary-foreground">{t(language, "Check", "দেখুন")}</button>
                        </form>
                      </>
                    )}
                  </div>
                )}
                {/* TTS button for assistant messages */}
                {message.role === "assistant" && message.content && (
                  <button
                    onClick={() => speakText(message.content, index)}
                    disabled={isLoading}
                    className={cn(
                      "self-start flex items-center gap-1 px-2 py-1 rounded-full text-xs transition-all",
                      speakingIndex === index && isSpeaking
                        ? "bg-purple-accent/30 text-purple-accent"
                        : "bg-muted/30 hover:bg-muted/50 text-muted-foreground hover:text-foreground"
                    )}
                    title={speakingIndex === index && isSpeaking 
                      ? (language === "bn" ? "থামান" : language === "hi" ? "रोकें" : "Stop") 
                      : (language === "bn" ? "শুনুন" : language === "hi" ? "सुनें" : "Listen")}
                  >
                    {speakingIndex === index && isSpeaking ? (
                      <>
                        <VolumeX className="w-3 h-3" />
                        <span>{language === "bn" ? "থামান" : language === "hi" ? "रोकें" : "Stop"}</span>
                      </>
                    ) : (
                      <>
                        <Volume2 className="w-3 h-3" />
                        <span>{language === "bn" ? "শুনুন" : language === "hi" ? "सुनें" : "Listen"}</span>
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>
          ))}
          {isLoading && messages[messages.length - 1]?.role !== "assistant" && (
            <div className="flex gap-2 animate-fade-in">
              <div className="w-7 h-7 rounded-full bg-gradient-to-br from-purple-accent to-gold flex items-center justify-center">
                <Bot className="w-3.5 h-3.5 text-white" />
              </div>
              <div className="bg-muted/50 p-2.5 rounded-xl rounded-tl-sm flex items-center gap-1">
                <span className="w-2 h-2 bg-purple-accent rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                <span className="w-2 h-2 bg-purple-accent rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                <span className="w-2 h-2 bg-purple-accent rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
          
          {/* Quick Reply Buttons */}
          {!messages[messages.length - 1]?.widget && !isLoading && (
            <div className="flex flex-wrap gap-1.5 pt-2">
              {quickReplies[language].map((reply, idx) => (
                <button
                  key={idx}
                  onClick={() => runQuickAction(reply)}
                  className="px-2.5 py-1.5 text-xs bg-purple-accent/10 hover:bg-purple-accent/20 border border-purple-accent/30 rounded-full transition-all hover:-translate-y-0.5 active:scale-95 text-foreground animate-in fade-in zoom-in-95"
                  style={{ animationDelay: `${idx * 40}ms`, animationFillMode: "backwards" }}
                >
                  {reply.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Input */}
        <div className="p-3 border-t border-purple-accent/20">
          {pendingImage && (
            <div className="mb-2 flex items-center gap-2">
              <img src={pendingImage} alt="Photo ready to send" className="h-12 w-12 rounded-lg object-cover border border-gold/30" />
              <span className="text-[11px] text-muted-foreground flex-1">{t(language, "Photo attached — send to get matching jewellery", "ছবি যুক্ত হয়েছে — মানানসই গয়না পেতে পাঠান")}</span>
              <button type="button" onClick={() => setPendingImage(null)} className="w-6 h-6 rounded-full bg-muted/50 flex items-center justify-center" aria-label="Remove photo"><X className="w-3 h-3" /></button>
            </div>
          )}
          <input ref={fileInputRef} type="file" accept="image/jpeg,image/png,image/webp" capture="environment" className="hidden" onChange={onPickImage} aria-hidden="true" tabIndex={-1} />
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isLoading || isRecording || isProcessingVoice}
              className="w-8 h-8 shrink-0 rounded-full bg-muted/50 hover:bg-purple-accent/30 flex items-center justify-center transition-all disabled:opacity-50"
              title="Upload outfit or inspiration photo"
              aria-label="Upload outfit or inspiration photo"
            >
              <Paperclip className="w-3.5 h-3.5 text-foreground" />
            </button>
            {/* Voice Input Button */}
            <button
              onClick={toggleRecording}
              disabled={isLoading || isProcessingVoice}
              aria-pressed={isRecording}
              className={cn(
                "w-8 h-8 rounded-full flex items-center justify-center transition-all",
                isRecording 
                  ? "bg-red-500 animate-pulse" 
                  : isProcessingVoice
                  ? "bg-yellow-500"
                  : "bg-muted/50 hover:bg-purple-accent/30",
                (isLoading || isProcessingVoice) && "opacity-50 cursor-not-allowed"
              )}
              title={isRecording ? "Stop recording" : "Voice input"}
              aria-label={isRecording ? "Stop recording" : "Voice input"}
            >
              {isRecording ? (
                <MicOff className="w-3.5 h-3.5 text-white" />
              ) : isProcessingVoice ? (
                <Loader2 className="w-3.5 h-3.5 text-white animate-spin" />
              ) : (
                <Mic className="w-3.5 h-3.5 text-foreground" />
              )}
            </button>
            
            <input
              type="text"
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={e => e.key === "Enter" && !e.nativeEvent.isComposing && sendMessage()}
              aria-label={languageConfig[language].placeholder}
              maxLength={2000}
              placeholder={languageConfig[language].placeholder}
              className="flex-1 bg-muted/50 border border-purple-accent/20 rounded-full px-3 py-2 text-xs focus:outline-none focus:border-purple-accent/50 transition-colors"
              disabled={isRecording || isProcessingVoice}
            />
            <button
              onClick={() => sendMessage()}
              disabled={(!input.trim() && !pendingImage) || isLoading || isRecording || isProcessingVoice}
              className="w-8 h-8 rounded-full bg-gradient-to-br from-purple-accent to-gold flex items-center justify-center disabled:opacity-50 transition-opacity"
              aria-label="Send message"
            >
              <Send className="w-3.5 h-3.5 text-white" />
            </button>
          </div>
        </div>
      </div>
    </>
  );
};
