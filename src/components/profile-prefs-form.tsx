"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, Sparkles, X } from "lucide-react";
import {
  AGE_RANGE_OPTIONS,
  GENDER_OPTIONS,
  INTEREST_OPTIONS,
  type Profile,
} from "@/lib/types";
import { saveProfilePrefs } from "@/app/settings/actions";

type Initial = Partial<Pick<Profile, "display_name" | "gender" | "age_range" | "interests" | "favorite_brands" | "sizes" | "about">>;

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-full border px-3 py-1.5 text-sm font-medium transition-colors ${
        active
          ? "border-brand bg-brand text-brand-foreground"
          : "border-border bg-background text-foreground hover:bg-muted"
      }`}
    >
      {children}
    </button>
  );
}

export function ProfilePrefsForm({
  initial,
  mode = "settings",
  next = "/dashboard",
}: {
  initial: Initial;
  mode?: "settings" | "onboarding";
  next?: string;
}) {
  const router = useRouter();
  const [name, setName] = useState(initial.display_name ?? "");
  const [gender, setGender] = useState<string | null>(initial.gender ?? null);
  const [age, setAge] = useState<string | null>(initial.age_range ?? null);
  const [interests, setInterests] = useState<string[]>(initial.interests ?? []);
  const [brands, setBrands] = useState<string[]>(initial.favorite_brands ?? []);
  const [brandDraft, setBrandDraft] = useState("");
  const [sizes, setSizes] = useState(initial.sizes ?? "");
  const [about, setAbout] = useState(initial.about ?? "");
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const onboarding = mode === "onboarding";
  const toggle = (list: string[], set: (v: string[]) => void, v: string) =>
    set(list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

  function commitBrand() {
    const parts = brandDraft
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (parts.length) setBrands((prev) => Array.from(new Set([...prev, ...parts])));
    setBrandDraft("");
  }

  async function save(markOnboarded: boolean) {
    setBusy(true);
    setErr(null);
    const r = await saveProfilePrefs({
      display_name: name,
      gender,
      age_range: age,
      interests,
      favorite_brands: brands,
      sizes,
      about,
      markOnboarded,
    });
    setBusy(false);
    if (r?.error) {
      setErr(r.error);
      return;
    }
    if (onboarding) {
      router.push(next);
      router.refresh();
    } else {
      setSaved(true);
      setTimeout(() => setSaved(false), 1800);
      router.refresh();
    }
  }

  const label = "text-sm font-semibold text-foreground";
  const hint = "text-xs text-muted-foreground";
  const inputCls =
    "h-10 w-full rounded-lg border border-border bg-background px-3 text-sm outline-none focus-visible:border-ring";

  return (
    <div className="space-y-6">
      {onboarding && (
        <label className="block space-y-1.5">
          <span className={label}>Your name</span>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="How gift-givers will see you" className={inputCls} />
        </label>
      )}

      <div className="grid gap-5 sm:grid-cols-2">
        <div className="space-y-2">
          <p className={label}>Gender</p>
          <div className="flex flex-wrap gap-2">
            {GENDER_OPTIONS.map((g) => (
              <Chip key={g} active={gender === g} onClick={() => setGender(gender === g ? null : g)}>
                {g}
              </Chip>
            ))}
          </div>
        </div>
        <div className="space-y-2">
          <p className={label}>Age range</p>
          <div className="flex flex-wrap gap-2">
            {AGE_RANGE_OPTIONS.map((a) => (
              <Chip key={a} active={age === a} onClick={() => setAge(age === a ? null : a)}>
                {a}
              </Chip>
            ))}
          </div>
        </div>
      </div>

      <div className="space-y-2">
        <p className={label}>What do you like?</p>
        <p className={hint}>Tap all that apply — this helps people (and gift ideas) pick well.</p>
        <div className="flex flex-wrap gap-2">
          {INTEREST_OPTIONS.map((i) => (
            <Chip key={i} active={interests.includes(i)} onClick={() => toggle(interests, setInterests, i)}>
              {i}
            </Chip>
          ))}
        </div>
      </div>

      <div className="space-y-2">
        <p className={label}>Favorite brands</p>
        <p className={hint}>Type a brand and press Enter (or use commas).</p>
        {brands.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {brands.map((b) => (
              <span key={b} className="inline-flex items-center gap-1 rounded-full bg-muted px-3 py-1.5 text-sm font-medium text-foreground">
                {b}
                <button type="button" onClick={() => setBrands((prev) => prev.filter((x) => x !== b))} aria-label={`Remove ${b}`} className="text-muted-foreground hover:text-brand-strong">
                  <X className="h-3.5 w-3.5" />
                </button>
              </span>
            ))}
          </div>
        )}
        <input
          value={brandDraft}
          onChange={(e) => setBrandDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === ",") {
              e.preventDefault();
              commitBrand();
            }
          }}
          onBlur={commitBrand}
          placeholder="e.g. Nike, Lululemon, Apple"
          className={inputCls}
        />
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <label className="block space-y-1.5">
          <span className={label}>Sizes <span className="font-normal text-muted-foreground">(optional)</span></span>
          <input value={sizes} onChange={(e) => setSizes(e.target.value)} placeholder="Shirt M · Shoe 10 · Jeans 32×30" className={inputCls} />
        </label>
        <label className="block space-y-1.5">
          <span className={label}>Anything else <span className="font-normal text-muted-foreground">(optional)</span></span>
          <input value={about} onChange={(e) => setAbout(e.target.value)} placeholder="Colors you love, things to avoid…" className={inputCls} />
        </label>
      </div>

      {err && <p className="text-sm text-brand-strong">{err}</p>}

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => save(onboarding)}
          disabled={busy}
          className="inline-flex h-11 items-center gap-2 rounded-lg bg-brand px-5 text-sm font-semibold text-brand-foreground transition-colors hover:bg-brand-strong disabled:opacity-60"
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : onboarding ? <Sparkles className="h-4 w-4" /> : <Check className="h-4 w-4" />}
          {onboarding ? "Save & continue" : "Save profile"}
        </button>
        {onboarding && (
          <button
            type="button"
            onClick={() => {
              setBusy(true);
              saveProfilePrefs({ markOnboarded: true }).finally(() => {
                router.push(next);
                router.refresh();
              });
            }}
            disabled={busy}
            className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            Skip for now
          </button>
        )}
        {saved && <span className="text-sm font-medium text-accent">Saved ✓</span>}
      </div>
    </div>
  );
}
