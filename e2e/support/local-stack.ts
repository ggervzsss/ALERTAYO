import { execFileSync } from "node:child_process";
import path from "node:path";

/** URLs and keys of the local Supabase stack started by `npm run e2e:stack`. */
export interface LocalStack {
  apiUrl: string;
  /** Browser key: the publishable key, or the legacy anon key on older CLIs. */
  publicKey: string;
  serviceKey: string;
  dbContainer: string;
}

let cached: LocalStack | null = null;

export function localStack(): LocalStack {
  if (cached) return cached;
  const bin = path.join(process.cwd(), "node_modules", ".bin", "supabase");
  let out: string;
  try {
    out = execFileSync(bin, ["status", "-o", "env"], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
  } catch {
    throw new Error("The local Supabase stack is not running. Start it with: npm run e2e:stack");
  }
  const env = Object.fromEntries(
    out
      .split("\n")
      .map((l) => l.match(/^([A-Z_]+)="?(.*?)"?$/))
      .filter((m): m is RegExpMatchArray => !!m)
      .map((m) => [m[1], m[2]]),
  );
  const apiUrl = env.API_URL;
  const publicKey = env.PUBLISHABLE_KEY || env.ANON_KEY;
  const serviceKey = env.SECRET_KEY || env.SERVICE_ROLE_KEY;
  if (!apiUrl || !publicKey || !serviceKey) throw new Error(`Unexpected \`supabase status\` output:\n${out}`);
  // Never let the suite run against a hosted project: it creates and deletes data.
  const host = new URL(apiUrl).hostname;
  if (host !== "127.0.0.1" && host !== "localhost") throw new Error(`Refusing to run E2E against ${apiUrl}`);
  cached = { apiUrl, publicKey, serviceKey, dbContainer: "supabase_db_alertayo" };
  return cached;
}
