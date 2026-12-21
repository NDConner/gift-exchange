"use client";

import { useState } from "react";
import { Check, Copy, Mail, Share2, UserPlus, X } from "lucide-react";

export function InviteButton({ url, variant = "card" }: { url: string; variant?: "card" | "button" }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const text = "Join me on Wishing Well — make a wishlist so gift-giving is easy (and still a surprise).";
  const message = `${text} ${url}`;
  const mailto = `mailto:?subject=${encodeURIComponent("Join me on Wishing Well")}&body=${encodeURIComponent(message)}`;
  const canShare = typeof navigator !== "undefined" && typeof navigator.share === "function";

  function copy() {
    navigator.clipboard?.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }
  async function nativeShare() {
    try {
      await navigator.share({ title: "Wishing Well", text, url });
    } catch {
      /* user dismissed */
    }
  }

  const panel = open && (
    <div className="mt-3 space-y-3 rounded-xl border border-border bg-background p-4">
      <div className="flex items-center gap-2">
        <input
          readOnly
          value={url}
          onFocus={(e) => e.currentTarget.select()}
          className="h-10 flex-1 rounded-lg border border-border bg-card px-3 text-sm text-foreground outline-none"
        />
        <button
          type="button"
          onClick={copy}
          className="inline-flex h-10 flex-none items-center gap-1.5 rounded-lg bg-brand px-3 text-sm font-semibold text-brand-foreground transition-colors hover:bg-brand-strong"
        >
          {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
          {copied ? "Copied" : "Copy link"}
        </button>
      </div>
      <div className="flex flex-wrap gap-2">
        {canShare && (
          <button
            type="button"
            onClick={nativeShare}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-2 text-sm font-medium transition-colors hover:bg-muted"
          >
            <Share2 className="h-4 w-4" /> Share…
          </button>
        )}
        <a
          href={mailto}
          className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card px-3 py-2 text-sm font-medium transition-colors hover:bg-muted"
        >
          <Mail className="h-4 w-4" /> Email an invite
        </a>
      </div>
    </div>
  );

  if (variant === "button") {
    return (
      <div>
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-4 py-2 text-sm font-medium transition-colors hover:bg-muted"
        >
          <UserPlus className="h-4 w-4" /> Invite
        </button>
        {panel}
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-brand/30 bg-brand/5 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="flex items-center gap-2 font-semibold text-foreground">
            <UserPlus className="h-5 w-5 text-brand" /> Invite friends & family
          </h2>
          <p className="mt-0.5 text-sm text-muted-foreground">
            The more people on Wishing Well, the easier everyone&rsquo;s gifting gets.
          </p>
        </div>
        <button
          type="button"
          onClick={() => (open ? setOpen(false) : canShare ? nativeShare() : setOpen(true))}
          className="inline-flex h-10 items-center gap-2 rounded-lg bg-brand px-5 text-sm font-semibold text-brand-foreground transition-colors hover:bg-brand-strong"
        >
          {open ? <X className="h-4 w-4" /> : <Share2 className="h-4 w-4" />}
          {open ? "Close" : "Share invite"}
        </button>
      </div>
      {!canShare && !open && (
        <button type="button" onClick={() => setOpen(true)} className="mt-2 text-sm font-medium text-brand-strong hover:underline">
          or copy a link
        </button>
      )}
      {panel}
    </div>
  );
}
