import { redirect } from "next/navigation";
import Link from "next/link";
import { Wordmark } from "@/components/brand";
import { createClient } from "@/lib/supabase/server";
import { ProfilePrefsForm } from "@/components/profile-prefs-form";
import type { Profile } from "@/lib/types";

export const dynamic = "force-dynamic";

function safeNext(raw: unknown): string {
  const v = String(raw ?? "");
  return v.startsWith("/") && !v.startsWith("//") ? v : "/dashboard";
}

export default async function WelcomePage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const next = safeNext((await searchParams).next);
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("display_name,gender,age_range,interests,interest_details,likes,favorite_brands,budget,sizes,about")
    .eq("id", user.id)
    .single();
  const p = (profile ?? {}) as Partial<Profile>;

  return (
    <div className="flex flex-1 flex-col">
      <header className="border-b border-border">
        <div className="mx-auto flex w-full max-w-2xl items-center justify-between px-6 py-4">
          <Wordmark href="/dashboard" />
          <Link href={next} className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground">
            Skip
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-2xl flex-1 px-6 py-10">
        <h1 className="text-3xl font-semibold tracking-tight text-foreground">
          Welcome{p.display_name ? `, ${p.display_name}` : ""} 🎁
        </h1>
        <p className="mt-2 text-muted-foreground">
          Tell us a little about yourself. It&rsquo;s all optional, but the more you share, the better your
          gift ideas get — and the easier it is for others to shop for you. You can change any of this later in Settings.
        </p>

        <div className="mt-8 rounded-2xl border border-border bg-card p-6">
          <ProfilePrefsForm
            initial={{
              display_name: p.display_name ?? "",
              gender: p.gender ?? null,
              age_range: p.age_range ?? null,
              interests: p.interests ?? [],
              interest_details: p.interest_details ?? {},
              likes: p.likes ?? [],
              favorite_brands: p.favorite_brands ?? [],
              budget: p.budget ?? null,
              sizes: p.sizes ?? "",
              about: p.about ?? "",
            }}
            mode="onboarding"
            next={next}
          />
        </div>
      </main>
    </div>
  );
}
