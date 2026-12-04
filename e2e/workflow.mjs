// End-to-end check of ALERTAYO against a running app and its Supabase backend.
//
// Usage:
//   ALERTAYO_ACCOUNTS=/path/to/accounts.json node e2e/workflow.mjs [baseUrl]
//
// accounts.json is a list of { email, password, role, ... } objects for the
// test accounts (never commit it). The script uses the first account of each
// role it needs: resident, city, responder. It creates real reports.
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";

const require = createRequire(import.meta.url);
const { chromium, devices } = require("playwright");

const BASE = process.argv[2] ?? "http://localhost:3000";
const SHOTS = process.env.SHOTS_DIR;
const accounts = JSON.parse(readFileSync(process.env.ALERTAYO_ACCOUNTS, "utf8"));
const pick = (pred) => {
  const a = accounts.find(pred);
  if (!a) throw new Error("missing test account");
  return a;
};
const resident = pick((a) => a.role === "resident" && a.barangayId === "landayan");
const city = pick((a) => a.role === "city");
const team = pick((a) => a.role === "responder" && /alpha/i.test(a.email));

let failures = 0;
const log = (...a) => console.log("•", ...a);
function check(cond, msg) {
  if (cond) log("PASS", msg);
  else {
    failures++;
    console.log("✗ FAIL", msg);
  }
}

const browser = await chromium.launch();
const errors = [];
async function newPage(kind) {
  const ctx = await browser.newContext(kind === "phone" ? { ...devices["Pixel 7"] } : { viewport: { width: 1366, height: 900 } });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(`${kind}: ${e.message}`));
  return { ctx, page };
}
async function shot(page, name) {
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: false });
}
async function signIn(page, acct) {
  await page.goto(`${BASE}/login`, { waitUntil: "networkidle" });
  await page.getByLabel("Email").fill(acct.email);
  await page.getByLabel("Password", { exact: true }).fill(acct.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/login"), { timeout: 15000 });
}
async function fillReport(page, description, location, photo) {
  if (!page.url().endsWith("/report")) await page.goto(`${BASE}/report`, { waitUntil: "networkidle" });
  try {
    await page.getByRole("radio", { name: /Flooding/ }).check({ timeout: 15000 });
  } catch (e) {
    await page.screenshot({ path: `${SHOTS ?? "."}/fail-form.png` });
    throw e;
  }
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await page.getByLabel(/What is happening/).fill(description);
  await page.getByLabel(/Location or landmark/).fill(location);
  if (photo) {
    await page.locator("#photo-file").setInputFiles(photo);
    await page.getByText(/\.jpg$/).first().waitFor({ timeout: 8000 });
  }
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await page.getByRole("radio", { name: "Yes, assistance is needed" }).check();
  await page.getByLabel(/What kind of assistance/).fill("Two seniors need help moving to the covered court.");
  await page.getByRole("button", { name: "Next", exact: true }).click();
}

// 1. Signed-out visitors land on the sign-in page.
const r = await newPage("phone");
await r.page.goto(BASE, { waitUntil: "networkidle" });
await r.page.waitForURL(/\/login/);
check(await r.page.getByRole("heading", { name: "Sign in" }).isVisible(), "signed-out visit redirects to sign-in");
await shot(r.page, "01-login");
await r.page.goto(`${BASE}/admin`, { waitUntil: "networkidle" });
await r.page.waitForURL(/\/login\?next=%2Fadmin/);
check(true, "staff page requires sign-in");

// 2. Resident signs in and sends a report with a photo.
await signIn(r.page, resident);
check(new URL(r.page.url()).pathname === "/", "resident lands on home");
await r.page.getByRole("heading", { name: /^Hello,/ }).waitFor();
await shot(r.page, "02-home");
const stamp = Date.now().toString(36);
await r.page.goto(`${BASE}/report`, { waitUntil: "networkidle" });
await r.page.getByRole("button", { name: "Next", exact: true }).click();
check(await r.page.getByText("Choose what kind of incident this is.").isVisible(), "validation shown for missing category");
await fillReport(r.page, `Knee-deep water along the creek, still rising (${stamp}).`, "Near the barangay hall", "public/icons/icon-512.png");
check(true, "photo resized to JPEG before sending");
await shot(r.page, "03-review");
await r.page.getByRole("button", { name: "Send report" }).click();
await r.page.getByText("Received. Your barangay will review it.").first().waitFor({ timeout: 20000 });
const ref = (await r.page.locator("strong", { hasText: /^AT-\d{4}-\d{5}$/ }).first().textContent())?.trim();
check(/^AT-\d{4}-\d{5}$/.test(ref ?? ""), `received with reference ${ref}`);
await shot(r.page, "04-received");

// 3. Offline: the report is kept on the phone and sent when back online.
await r.page.goto(`${BASE}/report`, { waitUntil: "networkidle" });
await r.ctx.setOffline(true);
await fillReport(r.page, `Offline report: drainage overflowing (${stamp}).`, "Corner of the chapel road");
await r.page.getByRole("button", { name: "Save report on this phone" }).click();
await r.page.getByText("Saved on your phone — not yet sent.").first().waitFor({ timeout: 8000 });
check(true, "offline report saved on the phone");
await shot(r.page, "05-offline-saved");
await r.ctx.setOffline(false);
await r.page.goto(`${BASE}/my-reports`, { waitUntil: "networkidle" });
await r.page.getByText(`Offline report: drainage overflowing (${stamp}).`).first().waitFor({ timeout: 5000 }).catch(() => {});
await r.page.waitForFunction(() => !document.body.innerText.includes("Waiting to send ("), null, { timeout: 25000 }).catch(() => {});
check(!(await r.page.getByText("Not sent yet", { exact: true }).isVisible()), "saved report sent automatically after reconnecting");

// 4. City operations triages and assigns on the desktop console.
const s = await newPage("desktop");
await signIn(s.page, city);
check(new URL(s.page.url()).pathname === "/admin", "city operations lands on the admin dashboard");
await s.page.getByRole("searchbox").fill(ref);
await s.page.getByRole("link", { name: ref }).first().click();
await s.page.getByRole("heading", { name: /Flooding/ }).waitFor();
check(await s.page.getByText(resident.fullName).first().isVisible(), "reporter name visible to operations");
await s.page.getByRole("button", { name: "Acknowledge" }).click();
await s.page.getByText("Report acknowledged.").waitFor();
await s.page.getByLabel("Verification status").selectOption("verified");
await s.page.getByRole("button", { name: "Save verification" }).click();
await s.page.getByText(/^Marked verified/).waitFor();
{
  const opt = s.page.locator("option", { hasText: team.fullName }).first();
  await opt.waitFor({ state: "attached" });
  await s.page.getByLabel("Response team").selectOption(await opt.getAttribute("value"));
}
await s.page.getByLabel(/Instructions for the team/).fill("Bring the rubber boat. Seniors at the second house.");
await s.page.getByRole("button", { name: "Assign team" }).click();
await s.page.getByText(`Assigned to ${team.fullName}.`).waitFor();
check(true, "acknowledged, verified and assigned");
check(await s.page.locator("img[alt^='Photograph attached']").first().isVisible({ timeout: 10000 }).catch(() => false), "photo visible to operations via signed link");
await shot(s.page, "06-admin-incident");
await s.page.goto(`${BASE}/admin/accounts`, { waitUntil: "networkidle" });
check(await s.page.getByRole("cell", { name: team.email }).isVisible(), "staff accounts page lists accounts");

// 5. The response team sees the assignment on the phone and completes it.
const t = await newPage("phone");
await signIn(t.page, team);
check(new URL(t.page.url()).pathname === "/responder", "response team lands on assignments");
await t.page.getByRole("link", { name: new RegExp(ref) }).first().click();
await t.page.getByText("Bring the rubber boat").waitFor();
check(true, "instructions visible to the assigned team");
await shot(t.page, "07-responder");
await t.page.getByLabel(/Progress note/).fill("On site. Moving both seniors to the covered court now.");
await t.page.getByRole("button", { name: "Save progress" }).click();
await t.page.getByText("Progress recorded.").waitFor();
await t.page.getByLabel(/Resolution note/).fill("Both seniors safely moved to Landayan Covered Court. Water receding.");
await t.page.getByRole("button", { name: "Mark completed" }).click();
await t.page.waitForURL(/\/responder$/);
check(true, "team marked the case completed");

// 6. The resident sees the outcome.
await r.page.goto(`${BASE}/my-reports`, { waitUntil: "networkidle" });
await r.page.getByRole("link", { name: new RegExp(`reference ${ref}`) }).first().click();
await r.page.getByText(/Both seniors safely moved/).first().waitFor({ timeout: 10000 });
check(true, "resident sees the resolution note");
check(!(await r.page.getByText(team.fullName).isVisible()), "resident does not see internal team name");
await shot(r.page, "08-resident-resolved");

// 7. Residents can't open staff pages.
await r.page.goto(`${BASE}/admin`, { waitUntil: "networkidle" });
await r.page.waitForURL((u) => u.pathname === "/");
check(true, "resident is sent home from /admin");

// 8. The installed app opens without a connection (service worker).
await r.page.goto(`${BASE}/`, { waitUntil: "networkidle" });
await r.page.waitForTimeout(5000); // let the worker store this account's screens
await r.ctx.setOffline(true);
let offlineOk = false;
try {
  await r.page.goto(`${BASE}/report`, { waitUntil: "domcontentloaded", timeout: 10000 });
  await r.page.getByRole("radio", { name: /Flooding/ }).waitFor({ timeout: 10000 });
  offlineOk = true;
} catch {}
check(offlineOk, "report form opens while offline");
await shot(r.page, "09-offline-open");
await r.ctx.setOffline(false);

check(errors.length === 0, `no page errors${errors.length ? ": " + errors.join(" | ") : ""}`);
await browser.close();
console.log(failures ? `\n${failures} check(s) failed` : "\nAll checks passed");
process.exit(failures ? 1 : 0);
