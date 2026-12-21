import { NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const maxDuration = 60; // live web search can take a while

const MODEL = "claude-sonnet-5-6";

type Prof = {
  display_name: string | null;
  gender: string | null;
  age_range: string | null;
  interests: string[] | null;
  interest_details: Record<string, string> | null;
  likes: string[] | null;
  favorite_brands: string[] | null;
  budget: string | null;
  sizes: string | null;
  about: string | null;
};

function buildPrompt(p: Prof, opts: { self: boolean; occasion?: string | null; budget?: string | null }): string {
  const name = opts.self ? "myself" : p.display_name || "this person";
  const facts: string[] = [];
  if (p.gender) facts.push(`Gender: ${p.gender}`);
  if (p.age_range) facts.push(`Age range: ${p.age_range}`);
  if (p.interests?.length) facts.push(`Interests: ${p.interests.join(", ")}`);
  const details = Object.entries(p.interest_details ?? {}).filter(([, v]) => v?.trim());
  if (details.length) facts.push(`Specifics by interest:\n${details.map(([k, v]) => `  - ${k}: ${v}`).join("\n")}`);
  if (p.likes?.length) facts.push(`Other things they like: ${p.likes.join(", ")}`);
  if (p.favorite_brands?.length) facts.push(`Favorite brands: ${p.favorite_brands.join(", ")}`);
  if (p.sizes) facts.push(`Sizes: ${p.sizes}`);
  if (p.about) facts.push(`Other notes: ${p.about}`);
  if (opts.occasion) facts.push(`Occasion: ${opts.occasion}`);
  // Per-request budget wins; otherwise fall back to the saved profile budget.
  const budget = opts.budget || p.budget;
  if (budget) facts.push(`Budget: ${budget}`);
  const profile = facts.length ? facts.join("\n") : "No preferences provided — suggest broadly appealing, popular gifts.";

  return `I'm looking for gift ideas for ${name}. Here is what I know:
${profile}

Use web search to find specific, currently-available gift ideas that fit — favor things that are well-reviewed, popular or trending right now, and call out a genuine deal or sale if you find one. Prefer the person's favorite brands and interests. Mix price points if no budget is given.

Then respond with ONLY a JSON array (no prose, no code fences) of 6 to 8 ideas. Each element:
{
  "title": "concise product name",
  "blurb": "one sentence (max ~160 chars) on why it fits; mention a deal/sale or that it's trending if true",
  "price_range": "approx price like \\"$40–$60\\" or null",
  "category": "one of: Clothes, Shoes, Jewelry & accessories, Beauty & grooming, Tech & gadgets, Home & kitchen, Books, Games & toys, Outdoors & sports, Music, Entertainment & events, Food & drink, Art & crafts, Travel, Pets, Wellness & fitness, Other",
  "url": "a real link to buy it or to a search results page, or null"
}
Respond with ONLY the JSON array.`;
}

function extractJson(text: string): unknown[] {
  const cleaned = text.replace(/```json|```/g, "").trim();
  try {
    const v = JSON.parse(cleaned);
    if (Array.isArray(v)) return v;
  } catch {
    /* fall through */
  }
  const m = cleaned.match(/\[[\s\S]*\]/);
  if (m) {
    try {
      const v = JSON.parse(m[0]);
      if (Array.isArray(v)) return v;
    } catch {
      /* give up */
    }
  }
  return [];
}

const str = (v: unknown, max: number): string | null => {
  if (typeof v !== "string") return null;
  const t = v.trim();
  return t ? t.slice(0, max) : null;
};
const safeUrl = (v: unknown): string | null => {
  const s = str(v, 600);
  return s && /^https?:\/\//i.test(s) ? s : null;
};

export async function POST(req: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  if (!process.env.ANTHROPIC_API_KEY) {
    return NextResponse.json({ error: "ai_not_configured" });
  }

  let body: { forUserId?: string; occasion?: string | null; budget?: string | null };
  try {
    body = await req.json();
  } catch {
    body = {};
  }
  const self = !body.forUserId || body.forUserId === user.id;
  const targetId = self ? user.id : body.forUserId!;

  // Profiles are readable by any authenticated user (RLS), so a giver can get
  // ideas for the person they're shopping for.
  const { data: profile } = await supabase
    .from("profiles")
    .select("display_name,gender,age_range,interests,interest_details,likes,favorite_brands,budget,sizes,about")
    .eq("id", targetId)
    .single();
  if (!profile) return NextResponse.json({ error: "no_profile" }, { status: 404 });

  const prompt = buildPrompt(profile as Prof, {
    self,
    occasion: str(body.occasion, 80),
    budget: str(body.budget, 40),
  });

  try {
    const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
    const messages: Anthropic.MessageParam[] = [{ role: "user", content: prompt }];
    let finalText = "";
    // The web search server tool can return stop_reason "pause_turn"; resend the
    // assistant message to continue, up to a few hops.
    for (let hop = 0; hop < 4; hop++) {
      const msg = await client.messages.create({
        model: MODEL,
        max_tokens: 1800,
        tools: [{ type: "web_search_20250305", name: "web_search", max_uses: 4 }],
        messages,
      });
      if (msg.stop_reason === "pause_turn") {
        messages.push({ role: "assistant", content: msg.content });
        continue;
      }
      finalText = msg.content
        .filter((b) => b.type === "text")
        .map((b) => (b as { text?: string }).text ?? "")
        .join("\n");
      break;
    }

    const ideas = extractJson(finalText)
      .slice(0, 8)
      .map((raw) => {
        const r = (raw ?? {}) as Record<string, unknown>;
        return {
          title: str(r.title, 120),
          blurb: str(r.blurb, 240) ?? "",
          price_range: str(r.price_range, 40),
          category: str(r.category, 40),
          url: safeUrl(r.url),
        };
      })
      .filter((i) => i.title);

    return NextResponse.json({ ok: true, ideas });
  } catch (e) {
    const detail = (e as Error).message ?? "";
    // Web search can be disabled org-wide → clear, non-fatal signal to the UI.
    if (/web.?search/i.test(detail) && /not enabled|disabled/i.test(detail)) {
      return NextResponse.json({ error: "web_search_disabled" });
    }
    return NextResponse.json({ error: "generate_failed", detail }, { status: 502 });
  }
}
