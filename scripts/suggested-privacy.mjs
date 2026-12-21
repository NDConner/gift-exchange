// SUGGESTED-ITEM PRIVACY TEST — a giver's gift-idea suggestion is OWNER-BLIND.
// Nora owns a shared list; Gil (a giver) suggests an item. Asserts the owner
// never sees it (but sees her own items), other givers do, and the owner can't
// modify it. Exits non-zero on any failure.
//
// Run: node --env-file=.env.local scripts/suggested-privacy.mjs
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !anon || !service) {
  console.error("Missing Supabase env vars");
  process.exit(1);
}

const admin = createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });

const failures = [];
function check(name, cond, detail = "") {
  console.log(`${cond ? "PASS" : "FAIL"}  ${name}${detail ? "  — " + detail : ""}`);
  if (!cond) failures.push(name);
}

async function userClient(email) {
  const { data: link, error: le } = await admin.auth.admin.generateLink({ type: "magiclink", email });
  if (le) throw new Error(`generateLink ${email}: ${le.message}`);
  const c = createClient(url, anon, { auth: { persistSession: false, autoRefreshToken: false } });
  const { error } = await c.auth.verifyOtp({ type: "email", token_hash: link.properties.hashed_token });
  if (error) throw new Error(`verifyOtp ${email}: ${error.message}`);
  return c;
}

const OWNER = "nora.owner@example.com";
const GIL = "gil.giver@example.com";
const IVY = "ivy.giver@example.com";

let listId;
try {
  const { data: profs } = await admin.from("profiles").select("id, email").in("email", [OWNER, GIL, IVY]);
  const id = (e) => profs.find((p) => p.email === e).id;

  // Setup: Nora's shared list with one owner item, shared with Gil + Ivy.
  const { data: list } = await admin
    .from("lists")
    .insert({ owner_id: id(OWNER), title: "[SUGG-TEST] list", status: "shared" })
    .select()
    .single();
  listId = list.id;
  await admin.from("list_items").insert({ list_id: listId, title: "Owner Item", position: 1 });
  await admin.from("list_shares").insert([
    { list_id: listId, shared_with_user_id: id(GIL), source: "invite" },
    { list_id: listId, shared_with_user_id: id(IVY), source: "invite" },
  ]);

  // Gil (a giver) suggests an item — exercises the suggester INSERT policy.
  const gil = await userClient(GIL);
  const ins = await gil
    .from("list_items")
    .insert({ list_id: listId, title: "Secret Suggestion", position: 2, suggested_by: id(GIL) })
    .select()
    .single();
  check("giver CAN insert a suggested item", !ins.error && !!ins.data, ins.error?.message ?? "");
  const suggId = ins.data?.id;

  // A giver may NOT masquerade: insert with someone else's suggested_by is blocked.
  const spoof = await gil
    .from("list_items")
    .insert({ list_id: listId, title: "Spoof", position: 3, suggested_by: id(IVY) })
    .select();
  check("giver canNOT insert a suggestion as someone else", !!spoof.error || (spoof.data?.length ?? 0) === 0, spoof.error?.message ?? "");

  // A giver may NOT insert an owner item (suggested_by null).
  const asOwner = await gil.from("list_items").insert({ list_id: listId, title: "Nope", position: 4 }).select();
  check("giver canNOT insert a non-suggested (owner) item", !!asOwner.error || (asOwner.data?.length ?? 0) === 0, asOwner.error?.message ?? "");

  // OWNER: sees her own item, NOT the suggestion; can't touch the suggestion.
  const owner = await userClient(OWNER);
  const oItems = await owner.from("list_items").select("id,title").eq("list_id", listId);
  const titles = (oItems.data ?? []).map((r) => r.title);
  check("owner sees her own item", titles.includes("Owner Item"));
  check("owner does NOT see the suggestion", !titles.includes("Secret Suggestion"), `saw ${JSON.stringify(titles)}`);
  check("owner cannot read the suggestion by id", ((await owner.from("list_items").select("id").eq("id", suggId)).data?.length ?? -1) === 0);
  const oUpd = await owner.from("list_items").update({ title: "HACKED" }).eq("id", suggId).select();
  const oDel = await owner.from("list_items").delete().eq("id", suggId).select();
  check("owner's UPDATE of the suggestion affects 0 rows", (oUpd.data?.length ?? -1) === 0, oUpd.error?.message ?? `rows ${oUpd.data?.length}`);
  check("owner's DELETE of the suggestion affects 0 rows", (oDel.data?.length ?? -1) === 0, oDel.error?.message ?? `rows ${oDel.data?.length}`);

  // OTHER GIVER: sees both the owner item and the suggestion.
  const ivy = await userClient(IVY);
  const iItems = await ivy.from("list_items").select("title").eq("list_id", listId);
  const iTitles = (iItems.data ?? []).map((r) => r.title);
  check("other giver sees the owner item", iTitles.includes("Owner Item"));
  check("other giver sees the suggestion", iTitles.includes("Secret Suggestion"), `saw ${JSON.stringify(iTitles)}`);

  // SUGGESTER: can edit + remove their own suggestion.
  const up = await gil.from("list_items").update({ title: "Secret Suggestion v2" }).eq("id", suggId).select();
  check("suggester can edit their own suggestion", !up.error && (up.data?.length ?? 0) === 1, up.error?.message ?? "");

  // Confirm the owner's HACK attempt changed nothing.
  const { data: after } = await admin.from("list_items").select("title").eq("id", suggId).single();
  check("suggestion title intact after owner's write attempt", after?.title === "Secret Suggestion v2", `got ${after?.title}`);
} finally {
  if (listId) await admin.from("lists").delete().eq("id", listId);
}

console.log("");
if (failures.length) {
  console.error(`SUGGESTED-ITEM PRIVACY FAILED: ${failures.length} check(s) failed`);
  process.exit(1);
}
console.log("SUGGESTED-ITEM PRIVACY PASSED ✅  (a giver's suggestion is hidden from the owner)");
