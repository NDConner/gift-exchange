"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, Sparkles, X } from "lucide-react";
import {
  AGE_RANGE_OPTIONS,
  BUDGET_OPTIONS,
  GENDER_OPTIONS,
  INTEREST_OPTIONS,
  type Profile,
} from "@/lib/types";
import { saveProfilePrefs } from "@/app/settings/actions";

type Initial = Partial<
  Pick<
    Profile,
    | "display_name"
    | "gender"
    | "age_range"
    | "interests"
    | "interest_details"
    | "likes"
    | "favorite_brands"
    | "budget"
    | "sizes"
    | "about"
  >
>;

const labelCls = "text-sm font-semibold text-foreground";
const hintCls = "text-xs text-muted-foreground";
const inputCls =
  "h-10 w-full rounded-lg border border-border bg-background px-3 text-sm outline-none focus-visible:border-ring";

// Example prompts so "go deeper" feels concrete per category.
const DETAIL_PLACEHOLDERS: Record<string, string> = {
  Clothes: "styles, fits, colors — e.g. flannels, vintage tees",
  Shoes: "styles & brands — e.g. trail runners, size 10",
  "Jewelry & accessories": "metals, styles — e.g. silver, minimal",
  "Beauty & grooming": "brands, scents, routines",
  "Tech & gadgets": "e.g. mechanical keyboards, smart home, Apple",
  "Home & kitchen": "e.g. espresso gear, cast iron, candles",
  Books: "genres & authors — e.g. sci-fi, Sanderson",
  "Games & toys": "e.g. board games, Lego, Switch",
  "Outdoors & sports": "e.g. climbing, running, your team",
  Music: "genres, artists, gear — e.g. vinyl, indie",
  "Entertainment & events": "e.g. concerts, comedy, Broadway",
  "Food & drink": "e.g. hot sauce, bourbon, specialty coffee",
  "Art & crafts": "e.g. watercolor, pottery, knitting",
  Travel: "e.g. national parks, gear, carry-on",
  Pets: "pet type & brands — e.g. dog, Kong toys",
  "Wellness & fitness": "e.g. yoga, lifting, recovery",
};
const detailPlaceholder = (cat: string) => DETAIL_PLACEHOLDERS[cat] ?? "Add specifics (optional)";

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

function TagInput({
  label,
  hint,
  values,
  setValues,
  placeholder,
}: {
  label: string;
  hint: string;
  values: string[];
  setValues: (v: string[]) => void;
  placeholder: string;
}) {
  const [draft, setDraft] = useState("");
  const commit = () => {
    const parts = draft.split(",").map((s) => s.trim()).filter(Boolean);
    if (parts.length) setValues(Array.from(new Set([...values, ...parts])));
    setDraft("");
  };
  return (
    <div className="space-y-2">
      <p className={labelCls}>{label}</p>
      <p className={hintCls}>{hint}</p>
      {values.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {values.map((v) => (
            <span key={v} className="inline-flex items-center gap-1 rounded-full bg-muted px-3 py-1.5 text-sm font-medium text-foreground">
              {v}
              <button
                type="button"
                onClick={() => setValues(values.filter((x) => x !== v))}
                aria-label={`Remove ${v}`}
                className="text-muted-foreground hover:text-brand-strong"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </span>
          ))}
        </div>
      )}
      <input
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === ",") {
            e.preventDefault();
            commit();
          }
        }}
        onBlur={commit}
        placeholder={placeholder}
        className={inputCls}
      />
    </div>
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
  const [details, setDetails] = useState<Record<string, string>>(initial.interest_details ?? {});
  const [likes, setLikes] = useState<string[]>(initial.likes ?? []);
  const [brands, setBrands] = useState<string[]>(initial.favorite_brands ?? []);
  const [budget, setBudget] = useState<string | null>(initial.budget ?? null);
  const [sizes, setSizes] = useState(initial.sizes ?? "");
  const [about, setAbout] = useState(initial.about ?? "");
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const onboarding = mode === "onboarding";
  const toggleInterest = (v: string) =>
    setInterests((prev) => (prev.includes(v) ? prev.filter((x) => x !== v) : [...prev, v]));

  async function save(markOnboarded: boolean) {
    setBusy(true);
    setErr(null);
    const r = await saveProfilePrefs({
      display_name: name,
      gender,
      age_range: age,
      interests,
      interest_details: details,
      likes,
      favorite_brands: brands,
      budget,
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

  return (
    <div className="space-y-6">
      {onboarding && (
        <label className="block space-y-1.5">
          <span className={labelCls}>Your name</span>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="How gift-givers will see you" className={inputCls} />
        </label>
      )}

      <div className="grid gap-5 sm:grid-cols-2">
        <div className="space-y-2">
          <p className={labelCls}>Gender</p>
          <div className="flex flex-wrap gap-2">
            {GENDER_OPTIONS.map((g) => (
              <Chip key={g} active={gender === g} onClick={() => setGender(gender === g ? null : g)}>
                {g}
              </Chip>
            ))}
          </div>
        </div>
        <div className="space-y-2">
          <p className={labelCls}>Age range</p>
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
        <p className={labelCls}>
          Gift budget <span className="font-normal text-muted-foreground">(optional)</span>
        </p>
        <p className={hintCls}>Roughly the price range for gifts — tunes your gift ideas.</p>
        <div className="flex flex-wrap gap-2">
          {BUDGET_OPTIONS.map((b) => (
            <Chip key={b} active={budget === b} onClick={() => setBudget(budget === b ? null : b)}>
              {b}
            </Chip>
          ))}
        </div>
      </div>

      <div className="space-y-2">
        <p className={labelCls}>What do you like?</p>
        <p className={hintCls}>Tap all that apply — this helps people (and gift ideas) pick well.</p>
        <div className="flex flex-wrap gap-2">
          {INTEREST_OPTIONS.map((i) => (
            <Chip key={i} active={interests.includes(i)} onClick={() => toggleInterest(i)}>
              {i}
            </Chip>
          ))}
        </div>
      </div>

      {interests.length > 0 && (
        <div className="space-y-2 rounded-xl border border-border bg-muted/30 p-4">
          <p className={labelCls}>
            Want to go deeper? <span className="font-normal text-muted-foreground">(optional)</span>
          </p>
          <p className={hintCls}>Add specifics for anything you picked — styles, teams, genres, brands, anything.</p>
          <div className="mt-1 space-y-2">
            {interests.map((cat) => (
              <div key={cat} className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-3">
                <span className="text-sm font-medium text-foreground sm:w-44 sm:flex-none">{cat}</span>
                <input
                  value={details[cat] ?? ""}
                  onChange={(e) => setDetails((d) => ({ ...d, [cat]: e.target.value }))}
                  placeholder={detailPlaceholder(cat)}
                  className={inputCls}
                />
              </div>
            ))}
          </div>
        </div>
      )}

      <TagInput
        label="Other things you like"
        hint="Anything not above — type and press Enter (or use commas)."
        values={likes}
        setValues={setLikes}
        placeholder="e.g. mechanical keyboards, cold brew, Tennessee Vols, true-crime podcasts"
      />

      <TagInput
        label="Favorite brands"
        hint="Type a brand and press Enter (or use commas)."
        values={brands}
        setValues={setBrands}
        placeholder="e.g. Nike, Lululemon, Apple"
      />

      <div className="grid gap-5 sm:grid-cols-2">
        <label className="block space-y-1.5">
          <span className={labelCls}>Sizes <span className="font-normal text-muted-foreground">(optional)</span></span>
          <input value={sizes} onChange={(e) => setSizes(e.target.value)} placeholder="Shirt M · Shoe 10 · Jeans 32×30" className={inputCls} />
        </label>
        <label className="block space-y-1.5">
          <span className={labelCls}>Anything else <span className="font-normal text-muted-foreground">(optional)</span></span>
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
