// End-to-end walkthrough of the core workflow in a real browser.
// Usage: node e2e/workflow.mjs [baseUrl]   (requires the app to be running)
import { createRequire } from "node:module";

// Resolved with require() so a globally installed Playwright (NODE_PATH) also works.
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const BASE = process.argv[2] ?? "http://localhost:3000";
const SHOTS = process.env.SHOTS_DIR;
const log = (...a) => console.log("•", ...a);
let failures = 0;
function check(cond, msg) {
  if (cond) log("PASS", msg);
  else {
    failures++;
    console.log("✗ FAIL", msg);
  }
}

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => m.type() === "error" && errors.push(m.text()));

async function shot(name) {
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true });
}

async function switchRole(name) {
  await page.getByRole("button", { name: /Demo controls/ }).click();
  await page.getByRole("radio", { name: new RegExp(name) }).click();
  await page.waitForTimeout(600);
}

await page.goto(BASE, { waitUntil: "networkidle" });

// 1. Resident submits a report
await switchRole("Ana Dela Paz");
await page.goto(`${BASE}/report`, { waitUntil: "networkidle" });
await page.getByRole("button", { name: "Next", exact: true }).click();
check(await page.getByText("Choose what kind of incident this is.").isVisible(), "validation shown for missing category");
await page.getByRole("radio", { name: /Flooding/ }).check();
await page.getByRole("button", { name: "Next", exact: true }).click();
await page.getByLabel(/What is happening/).fill("E2E test: water rising fast near the demo plaza.");
await page.getByLabel(/Location or landmark/).fill("E2E plaza corner");
await page.getByRole("button", { name: "Next", exact: true }).click();
await page.getByRole("radio", { name: "Yes, assistance is needed" }).check();
await page.getByRole("button", { name: "Next", exact: true }).click();
await shot("01-review");
await page.getByRole("button", { name: "Send report" }).click();
await page.getByText("Received in the demo system — awaiting staff acknowledgment.").first().waitFor({ timeout: 8000 });
const refText = await page.locator("strong", { hasText: /^AY-\d{4}$/ }).first().textContent();
check(/^AY-\d{4}$/.test(refText ?? ""), `received with reference ${refText}`);
await shot("02-received");

// 2. Barangay personnel acknowledges
await switchRole("Rosa Lim");
await page.waitForURL(/\/ops$/);
await page.getByRole("link", { name: new RegExp(`${refText}`) }).filter({ visible: true }).first().click();
await page.getByRole("button", { name: "Acknowledge", exact: true }).click();
await page.getByText("Report acknowledged.").waitFor();
check(true, "barangay personnel acknowledged");
// Urgency while unverified
await page.getByLabel("Priority", { exact: true }).filter({ visible: true }).selectOption("urgent");
await page.getByRole("button", { name: "Save priority" }).click();
await page.getByText("Priority set to Urgent.").waitFor();
check(await page.getByText("Unverified").first().isVisible(), "urgent while still unverified");

// 3. City personnel assigns a responder
await switchRole("Lea Garcia");
await page.waitForURL(/\/ops$/);
await page.getByLabel("Search").filter({ visible: true }).fill(refText);
await page.getByRole("link", { name: new RegExp(`${refText}`) }).filter({ visible: true }).first().click();
await page.getByRole("button", { name: "Assign responder" }).click();
check(await page.getByText("Select a responder to assign.").isVisible(), "assignment requires a responder");
await page.getByLabel(/^Responder/).filter({ visible: true }).selectOption("resp-alpha");
await page.getByRole("button", { name: "Assign responder" }).click();
await page.getByText(/Assigned to Responder Team Alpha/).first().waitFor();
check(true, "city personnel assigned Team Alpha");
await shot("03-assigned");

// 4. Responder records progress and resolves
await switchRole("Responder Team Alpha");
await page.waitForURL(/\/responder$/);
await page.getByRole("link", { name: new RegExp(`${refText}`) }).filter({ visible: true }).first().click();
await page.getByLabel(/Progress note/).filter({ visible: true }).fill("Team Alpha (demo) on site, helping the family move.");
await page.getByRole("button", { name: "Save progress" }).click();
await page.getByText("Progress recorded.").waitFor();
await page.getByRole("button", { name: "Mark completed" }).click();
check(await page.getByText(/A resolution note is required/).isVisible(), "resolution requires a note");
await page.getByLabel(/Resolution note/).filter({ visible: true }).fill("Family moved to the demo center. Water receding (simulated).");
await page.getByRole("button", { name: "Mark completed" }).click();
await page.waitForURL(/\/responder$/);
let remaining = 1;
for (let t = 0; t < 20 && remaining; t++) {
  remaining = await page.getByRole("link", { name: new RegExp(`${refText}`) }).filter({ visible: true }).count();
  if (remaining) await page.waitForTimeout(250);
}
check(remaining === 0, "resolved case left the responder's list");

// 5. Resident sees the timeline
await switchRole("Ana Dela Paz");
await page.goto(`${BASE}/my-reports`, { waitUntil: "networkidle" });
await page.getByRole("link", { name: new RegExp(`View details and timeline.*${refText}`) }).filter({ visible: true }).click();
await page.getByText("Progress timeline").waitFor();
const body = await page.locator("main").innerText(); // innerText skips hidden (Activity) routes
for (const s of ["Received in the demo system", "Acknowledged by demo staff", "Assistance assigned — simulated response", "Response progress update", "Resolved", "Family moved to the demo center"]) {
  check(body.includes(s), `resident timeline shows "${s}"`);
}
check(!body.includes("Rosa Lim") && !body.includes("Priority"), "resident view hides staff names and internal priority");
await shot("04-resident-timeline");

// 6. Refresh preserves data
await page.reload({ waitUntil: "networkidle" });
await page.getByText("Progress timeline").waitFor();
check((await page.locator("main").innerText()).includes(refText), "data persists across refresh");

check(errors.length === 0, `no page errors${errors.length ? ": " + errors.join(" | ") : ""}`);
await browser.close();
console.log(failures ? `\n${failures} check(s) failed` : "\nAll workflow checks passed");
process.exit(failures ? 1 : 0);
