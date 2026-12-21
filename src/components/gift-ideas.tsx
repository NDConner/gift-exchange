"use client";

import { useState } from "react";
import { Check, ExternalLink, Loader2, Plus, Sparkles, X } from "lucide-react";
import type { GiftIdea } from "@/lib/types";

export function GiftIdeas({
  forUserId,
  targetName,
  selfMode = false,
  aiConfigured,
  addLabel,
  onAdd,
  triggerLabel,
  defaultBudget,
}: {
  forUserId?: string;
  targetName?: string;
  selfMode?: boolean;
  aiConfigured: boolean;
  addLabel: string;
  triggerLabel: string;
  defaultBudget?: string | null;
  onAdd: (idea: GiftIdea) => Promise<{ ok?: boolean; error?: string } | void> | void;
}) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [ideas, setIdeas] = useState<GiftIdea[]>([]);
  const [occasion, setOccasion] = useState("");
  const [budget, setBudget] = useState(defaultBudget ?? "");
  const [err, setErr] = useState<string | null>(null);
  const [added, setAdded] = useState<Set<number>>(new Set());
  const [ran, setRan] = useState(false);

  async function generate() {
    setLoading(true);
    setErr(null);
    setRan(true);
    try {
      const res = await fetch("/api/recommendations", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ forUserId: selfMode ? undefined : forUserId, occasion, budget }),
      });
      const json = await res.json();
      if (json?.error === "ai_not_configured")
        setErr("Gift ideas need an Anthropic API key — ask the admin to add one. (Everything else works without it.)");
      else if (json?.error === "web_search_disabled")
        setErr("Web search is turned off for this workspace — enable it in the Anthropic console to get live ideas.");
      else if (json?.error) setErr("Couldn't generate ideas right now — try again in a moment.");
      else {
        setIdeas((json.ideas ?? []) as GiftIdea[]);
        setAdded(new Set());
      }
    } catch {
      setErr("Couldn't reach the idea generator — try again.");
    }
    setLoading(false);
  }

  async function add(idea: GiftIdea, i: number) {
    const r = await onAdd(idea);
    if (!r || !("error" in r) || !r.error) setAdded((prev) => new Set(prev).add(i));
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-2 rounded-lg border border-brand/40 bg-brand/5 px-4 py-2.5 text-sm font-semibold text-brand-strong transition-colors hover:bg-brand/10"
      >
        <Sparkles className="h-4 w-4" /> {triggerLabel}
      </button>
    );
  }

  const inputCls = "h-10 w-full rounded-lg border border-border bg-background px-3 text-sm outline-none focus-visible:border-ring";
  return (
    <div className="rounded-2xl border border-brand/30 bg-card p-5">
      <div className="flex items-center justify-between">
        <h3 className="flex items-center gap-2 font-semibold text-foreground">
          <Sparkles className="h-4 w-4 text-brand" /> {selfMode ? "Gift ideas for you" : `Gift ideas for ${targetName ?? "them"}`}
        </h3>
        <button type="button" onClick={() => setOpen(false)} aria-label="Close" className="text-muted-foreground hover:text-foreground">
          <X className="h-4 w-4" />
        </button>
      </div>
      <p className="mt-1 text-sm text-muted-foreground">
        {aiConfigured
          ? "Tailored to the profile, with a live web search for current picks and deals."
          : "Add an Anthropic API key to turn this on — it searches the web for ideas that fit the profile."}
      </p>

      <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
        <input value={occasion} onChange={(e) => setOccasion(e.target.value)} placeholder="Occasion (optional)" className={inputCls} />
        <input value={budget} onChange={(e) => setBudget(e.target.value)} placeholder="Budget (optional)" className={inputCls} />
        <button
          type="button"
          onClick={generate}
          disabled={loading}
          className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg bg-brand px-4 text-sm font-semibold text-brand-foreground transition-colors hover:bg-brand-strong disabled:opacity-60"
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
          {loading ? "Searching…" : ran ? "Refresh" : "Get ideas"}
        </button>
      </div>

      {err && <p className="mt-3 text-sm text-brand-strong">{err}</p>}

      {loading && !ideas.length && (
        <p className="mt-4 text-sm text-muted-foreground">Searching the web for great picks — this can take a few seconds…</p>
      )}

      {ideas.length > 0 && (
        <ul className="mt-4 space-y-2.5">
          {ideas.map((idea, i) => (
            <li key={i} className="rounded-xl border border-border bg-background p-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-medium text-foreground">{idea.title}</p>
                  {idea.blurb && <p className="mt-0.5 text-sm text-muted-foreground">{idea.blurb}</p>}
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                    {idea.price_range && <span className="font-medium text-foreground">{idea.price_range}</span>}
                    {idea.category && <span className="rounded-full bg-muted px-2 py-0.5 text-muted-foreground">{idea.category}</span>}
                    {idea.url && (
                      <a href={idea.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-medium text-accent hover:underline">
                        <ExternalLink className="h-3 w-3" /> View
                      </a>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => add(idea, i)}
                  disabled={added.has(i)}
                  className={`inline-flex h-9 flex-none items-center gap-1.5 rounded-lg px-3 text-sm font-semibold transition-colors ${
                    added.has(i)
                      ? "bg-accent/10 text-accent"
                      : "bg-brand text-brand-foreground hover:bg-brand-strong"
                  }`}
                >
                  {added.has(i) ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                  {added.has(i) ? "Added" : addLabel}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
