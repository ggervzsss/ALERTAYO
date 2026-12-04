// ALERTAYO accounts function.
//
//   POST { action: "signup", email, password, fullName, barangayId, phone, consent }
//     Creates a resident account that can sign in immediately.
//   POST { action: "create_staff", email, password, fullName, title, role, barangayId?, phone? }
//     City operations only (Authorization: Bearer <access token>). Creates a
//     barangay, city or response-team account. A mobile number is required for
//     every account except city operations.
//
// Uses the service role key that Supabase provides to Edge Functions; it never
// leaves the server.
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function reply(status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_RE = /^[0-9+() -]{7,20}$/;

type Body = Record<string, unknown>;
const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return reply(405, { error: "Method not allowed." });

  const url = Deno.env.get("SUPABASE_URL")!;
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });

  let body: Body;
  try {
    body = (await req.json()) as Body;
  } catch {
    return reply(400, { error: "Invalid request." });
  }

  const email = str(body.email).toLowerCase();
  const password = typeof body.password === "string" ? body.password : "";
  const fullName = str(body.fullName);
  const barangayId = str(body.barangayId);
  const phone = str(body.phone);
  const fieldErrors: Record<string, string> = {};

  if (!EMAIL_RE.test(email) || email.length > 200) fieldErrors.email = "Enter a valid email address.";
  if (password.length < 8) fieldErrors.password = "Use at least 8 characters.";
  else if (password.length > 72) fieldErrors.password = "Use 72 characters or fewer.";
  if (fullName.length < 2 || fullName.length > 120) fieldErrors.fullName = "Enter a name (2 to 120 characters).";

  async function barangayExists(id: string) {
    const { data } = await admin.from("barangays").select("id").eq("id", id).maybeSingle();
    return Boolean(data);
  }

  if (body.action === "signup") {
    if (!barangayId || !(await barangayExists(barangayId))) fieldErrors.barangayId = "Choose your barangay.";
    if (!phone) fieldErrors.phone = "Enter your mobile number.";
    else if (!PHONE_RE.test(phone)) fieldErrors.phone = "Enter a valid mobile number.";
    if (body.consent !== true) fieldErrors.consent = "Please agree to the privacy notice to continue.";
    if (Object.keys(fieldErrors).length) return reply(422, { error: "Please check the highlighted fields.", fieldErrors });

    const { error } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: fullName, barangay_id: barangayId, phone },
    });
    if (error) {
      if (/already|exists|registered/i.test(error.message)) {
        return reply(409, { error: "An account with this email already exists. Sign in instead.", fieldErrors: { email: "Already registered." } });
      }
      return reply(400, { error: error.message });
    }
    return reply(201, { ok: true });
  }

  if (body.action === "create_staff") {
    const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
    const { data: caller } = token ? await admin.auth.getUser(token) : { data: { user: null } };
    if (!caller?.user) return reply(401, { error: "Please sign in again." });
    const { data: callerProfile } = await admin
      .from("profiles")
      .select("role, is_active")
      .eq("id", caller.user.id)
      .maybeSingle();
    if (!callerProfile || callerProfile.role !== "city" || !callerProfile.is_active) {
      return reply(403, { error: "Only city operations can create staff accounts." });
    }

    const role = str(body.role);
    const title = str(body.title);
    if (!["barangay", "city", "responder"].includes(role)) fieldErrors.role = "Choose an account type.";
    if (title.length < 2 || title.length > 120) fieldErrors.title = "Enter a position or unit name.";
    if (role === "barangay" && (!barangayId || !(await barangayExists(barangayId)))) {
      fieldErrors.barangayId = "Choose the barangay this account covers.";
    }
    if (!phone && role !== "city") fieldErrors.phone = "Enter a mobile number for this account.";
    else if (phone && !PHONE_RE.test(phone)) fieldErrors.phone = "Enter a valid mobile number.";
    if (Object.keys(fieldErrors).length) return reply(422, { error: "Please check the highlighted fields.", fieldErrors });

    const { data: created, error } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: fullName },
    });
    if (error || !created.user) {
      if (error && /already|exists|registered/i.test(error.message)) {
        return reply(409, { error: "An account with this email already exists.", fieldErrors: { email: "Already registered." } });
      }
      return reply(400, { error: error?.message ?? "Could not create the account." });
    }
    const { error: updateError } = await admin
      .from("profiles")
      .update({ role, title, full_name: fullName, phone: phone || null, barangay_id: role === "barangay" ? barangayId : null })
      .eq("id", created.user.id);
    if (updateError) {
      await admin.auth.admin.deleteUser(created.user.id);
      return reply(400, { error: updateError.message });
    }
    return reply(201, { ok: true, id: created.user.id });
  }

  return reply(400, { error: "Unknown action." });
});
