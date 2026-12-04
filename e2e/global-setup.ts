import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { ACCOUNTS, LOCAL_TEST_PASSWORD } from "./support/accounts";
import { localStack } from "./support/local-stack";

/**
 * Puts the local Supabase stack in a known state before every run: the test
 * accounts exist with the right roles, and supabase/seed.sql has reset the
 * centers, advisories and reports.
 */
export default async function globalSetup() {
  const stack = localStack();
  const admin = createClient(stack.apiUrl, stack.serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });

  const { data: list, error: listError } = await admin.auth.admin.listUsers({ perPage: 1000 });
  if (listError) throw listError;
  const existing = new Map(list.users.map((u) => [u.email, u.id]));

  for (const a of ACCOUNTS) {
    let id = existing.get(a.email);
    if (!id) {
      const { data, error } = await admin.auth.admin.createUser({
        email: a.email,
        password: LOCAL_TEST_PASSWORD,
        email_confirm: true,
        user_metadata: { full_name: a.fullName, barangay_id: a.barangayId, phone: a.phone },
      });
      if (error || !data.user) throw error ?? new Error(`Could not create ${a.email}`);
      id = data.user.id;
    } else {
      // A previous run may have changed the password through the UI.
      await admin.auth.admin.updateUserById(id, { password: LOCAL_TEST_PASSWORD });
    }
    // Same profile shape the accounts edge function writes.
    const { error } = await admin
      .from("profiles")
      .update({
        role: a.role,
        title: a.title ?? null,
        full_name: a.fullName,
        phone: a.phone,
        barangay_id: a.role === "barangay" || a.role === "resident" ? a.barangayId : null,
        is_active: true,
      })
      .eq("id", id);
    if (error) throw error;
  }

  execFileSync("docker", ["exec", "-i", stack.dbContainer, "psql", "-U", "postgres", "-d", "postgres", "-v", "ON_ERROR_STOP=1", "-q"], {
    input: readFileSync("supabase/seed.sql"),
    stdio: ["pipe", "ignore", "inherit"],
  });
}
