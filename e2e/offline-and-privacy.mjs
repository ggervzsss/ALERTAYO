// Browser checks for offline reporting, duplicate prevention, jurisdiction
// filters, public privacy and service-worker offline loading.
// Usage: node e2e/offline-and-privacy.mjs [baseUrl]  (use a production build for the SW check)
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const BASE = process.argv[2] ?? "http://localhost:3000";
let failures = 0;
const check = (c, m) => {
  console.log(c ? "• PASS" : "✗ FAIL", m);
  if (!c) failures++;
};

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));

const vis = (loc) => loc.filter({ visible: true });
async function setSettings(patch) {
  await page.evaluate((p) => {
    const key = "alertayo.demo-settings.v1";
    const cur = JSON.parse(localStorage.getItem(key) ?? "{}");
    localStorage.setItem(key, JSON.stringify({ personaId: "public", simulateOffline: false, failureMode: "none", ...cur, ...p }));
  }, patch);
}
async function go(path) {
  await page.goto(BASE + path, { waitUntil: "networkidle" });
}
async function fileReport(description) {
  await go("/report");
  await vis(page.getByRole("radio", { name: /Blocked road/ })).check();
  await vis(page.getByRole("button", { name: "Next", exact: true })).click();
  await vis(page.getByLabel(/What is happening/)).fill(description);
  await vis(page.getByLabel(/Location or landmark/)).fill("Offline test street");
  await vis(page.getByRole("button", { name: "Next", exact: true })).click();
  await vis(page.getByRole("radio", { name: "No, just reporting" })).check();
  await vis(page.getByRole("button", { name: "Next", exact: true })).click();
}
async function inboxText(personaId) {
  await setSettings({ personaId });
  await go("/ops");
  await vis(page.getByText(/Showing \d+ of \d+ incidents/)).waitFor();
  return page.locator("main").innerText();
}

await go("/");
// Start from clean demo data.
await page.evaluate(async () => {
  for (const name of ["alertayo-demo-system", "alertayo-device"]) {
    await new Promise((r) => {
      const req = indexedDB.deleteDatabase(name);
      req.onsuccess = req.onerror = req.onblocked = () => r();
    });
  }
  localStorage.clear();
});

// --- Offline report stays on the device -----------------------------------
await setSettings({ personaId: "res-ana", simulateOffline: true });
await fileReport("OFFLINE-ONLY report made while simulating offline.");
await vis(page.getByRole("button", { name: "Save report on this device" })).click();
await vis(page.getByText("Saved on your device — not yet sent.")).first().waitFor();
check(true, "offline submission shows the unsent message");

await page.reload({ waitUntil: "networkidle" });
await go("/my-reports");
check((await page.locator("main").innerText()).includes("Waiting on this device (1)"), "pending report survives a refresh");

let text = await inboxText("brgy-a");
check(!text.includes("OFFLINE-ONLY"), "barangay personnel cannot see the unsent report");
text = await inboxText("city-ops");
check(!text.includes("OFFLINE-ONLY"), "city personnel cannot see the unsent report");

// --- Connectivity returns: delivered through the same submission path ----------
await setSettings({ personaId: "res-ana", simulateOffline: false });
await go("/my-reports");
await page.waitForTimeout(2500); // auto-send on load when online
text = await page.locator("main").innerText();
check(!text.includes("Waiting on this device"), "pending report delivered once the demo connection is back");
text = await inboxText("brgy-a");
check(text.includes("OFFLINE-ONLY"), "delivered report now visible to barangay personnel");

// --- Lost confirmation + repeated retries: no duplicates ----------------------
await setSettings({ personaId: "res-ana", failureMode: "fail_after_receipt" });
await fileReport("RETRY-TEST report with a lost confirmation.");
await vis(page.getByRole("button", { name: "Send report" })).click();
await vis(page.getByText(/Not sent yet/)).first().waitFor({ timeout: 8000 });
check(true, "lost confirmation shows a failure and keeps the report on the device");
for (let i = 0; i < 3; i++) {
  await vis(page.getByRole("button", { name: /Retry sending/ })).first().click().catch(() => {});
  await page.waitForTimeout(1200);
}
await setSettings({ failureMode: "none" });
text = await inboxText("city-ops");
const occurrences = text.split("RETRY-TEST").length - 1;
check(occurrences === 1, `retries created exactly one incident (found ${occurrences})`);

// --- Jurisdiction --------------------------------------------------------------
text = await inboxText("brgy-b");
check(!text.includes("Demo Barangay A") || text.includes("Scoped to Demo Barangay B"), "barangay B inbox scoped");
const rowsB = await vis(page.locator("main li")).allInnerTexts();
check(rowsB.length > 0 && rowsB.every((r) => r.includes("Demo Barangay B")), "every barangay B row is in Demo Barangay B");
check(!text.includes("OFFLINE-ONLY"), "barangay B cannot see a Demo Barangay A report");

// --- Public pages exclude private details ------------------------------------
await setSettings({ personaId: "public" });
for (const path of ["/", "/advisories", "/centers", "/map"]) {
  await go(path);
  await page.waitForTimeout(800);
  let t = await page.locator("main").innerText();
  if (path === "/map") {
    await vis(page.getByRole("tab", { name: /List view/ })).click();
    t += await page.locator("main").innerText();
  }
  const leaked = ["Ana Dela Paz", "Ben Santos", "Carla", "09XX", "AY-00", "OFFLINE-ONLY", "Sample Street", "Mr. T"].filter((s) => t.includes(s));
  check(leaked.length === 0, `public ${path} shows no private details${leaked.length ? " (leaked: " + leaked.join(", ") + ")" : ""}`);
}
await go("/my-reports");
check((await page.locator("main").innerText()).includes("Choose a resident demo role"), "public visitor cannot open report history");

// --- Service worker: previously loaded reporting screen opens offline ---------
const swReady = await page.evaluate(async () => {
  if (!("serviceWorker" in navigator)) return false;
  const reg = await Promise.race([navigator.serviceWorker.ready, new Promise((r) => setTimeout(() => r(null), 5000))]);
  return !!reg;
});
if (swReady) {
  await setSettings({ personaId: "res-ben" });
  await go("/report"); // visit once online so the shell is cached
  await page.waitForTimeout(500);
  await ctx.setOffline(true);
  await page.reload({ waitUntil: "domcontentloaded" }).catch(() => {});
  await page.getByRole("heading", { name: "Report an incident" }).waitFor({ timeout: 8000 }).catch(() => {});
  check(await page.getByRole("heading", { name: "Report an incident" }).isVisible(), "report screen reloads while the browser is offline");
  check((await page.locator("header").innerText()).includes("Offline"), "header shows offline status");
  await ctx.setOffline(false);
} else {
  console.log("- SKIP service-worker check (not registered; run against a production build)");
}

check(errors.length === 0, `no page errors${errors.length ? ": " + errors.join(" | ") : ""}`);
await browser.close();
console.log(failures ? `\n${failures} check(s) failed` : "\nAll offline/privacy checks passed");
process.exit(failures ? 1 : 0);
