import type { Browser, BrowserContextOptions, Page, TestInfo } from "@playwright/test";
import { account, authFile, type SignedInKey } from "./support/accounts";
import { expect, onScreen, stamp, test } from "./support/test";

/**
 * The whole incident workflow, end to end, in the project's viewport:
 * a resident reports (online and offline), city operations triages and
 * assigns, the response team completes it, and the resident sees the outcome.
 */

const resident = account("ana");
const team = account("alpha");

/** A signed-in browser context with the same device settings as this project. */
async function openAs(browser: Browser, testInfo: TestInfo, key: SignedInKey): Promise<Page> {
  const u = testInfo.project.use;
  const options: BrowserContextOptions = {
    baseURL: u.baseURL,
    viewport: u.viewport,
    userAgent: u.userAgent,
    deviceScaleFactor: u.deviceScaleFactor,
    isMobile: u.isMobile,
    hasTouch: u.hasTouch,
    locale: u.locale,
    timezoneId: u.timezoneId,
    storageState: authFile(key),
  };
  const page = await (await browser.newContext(options)).newPage();
  page.on("pageerror", (e) => {
    throw new Error(`${key}: ${e.message}`);
  });
  return page;
}

async function fillReport(page: Page, description: string, location: string, photo?: string) {
  await page.getByRole("radio", { name: /Flooding/ }).check();
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await page.getByLabel(/What is happening/).fill(description);
  await page.getByLabel(/Location or landmark/).fill(location);
  if (photo) {
    await page.locator("#photo-file").setInputFiles(photo);
    await expect(onScreen(page, /\.jpg$/).first()).toBeVisible();
  }
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await page.getByRole("radio", { name: "Yes, assistance is needed" }).check();
  await page.getByLabel(/What kind of assistance/).fill("Two seniors need help moving to the covered court.");
  await page.getByRole("button", { name: "Next", exact: true }).click();
}

test.describe.configure({ mode: "serial" });

test("report → triage → assign → complete → resident sees the outcome", async ({ browser }, testInfo) => {
  test.setTimeout(180_000);
  const tag = stamp(testInfo);

  // 1. The resident sends a report with a photo.
  const r = await openAs(browser, testInfo, "ana");
  await r.goto("/report");
  await fillReport(r, `Knee-deep water along the creek, still rising (${tag}).`, "Near the barangay hall", "public/icons/icon-512.png");
  await r.getByRole("button", { name: "Send report" }).click();
  await expect(onScreen(r, "Received. Your barangay will review it.").first()).toBeVisible({ timeout: 20_000 });
  const ref = (await r.locator("strong", { hasText: /^AT-\d{4}-\d{5}$/ }).first().textContent())!.trim();
  expect(ref).toMatch(/^AT-\d{4}-\d{5}$/);

  // 2. Offline, the next report is kept on the phone and sent once back online.
  await r.goto("/report");
  await r.getByRole("radio", { name: /Flooding/ }).waitFor();
  await r.context().setOffline(true);
  await fillReport(r, `Offline report: drainage overflowing (${tag}).`, "Corner of the chapel road");
  await r.getByRole("button", { name: "Save report on this phone" }).click();
  await expect(onScreen(r, "Saved on your phone — not yet sent.").first()).toBeVisible();
  await r.context().setOffline(false);
  await r.goto("/my-reports");
  await expect(onScreen(r, "Not sent yet")).toHaveCount(0, { timeout: 30_000 });

  // 3. City operations acknowledges, verifies and assigns a team.
  const s = await openAs(browser, testInfo, "city");
  await s.goto("/admin");
  await s.getByRole("searchbox").filter({ visible: true }).fill(ref);
  await s.getByRole("link", { name: ref }).filter({ visible: true }).first().click();
  await expect(s.getByRole("heading", { name: /Flooding/ }).filter({ visible: true }).first()).toBeVisible();
  await expect(onScreen(s, resident.fullName).first()).toBeVisible();
  await s.getByRole("button", { name: "Acknowledge" }).click();
  await expect(onScreen(s, "Report acknowledged.").first()).toBeVisible();
  await s.getByLabel("Verification", { exact: true }).selectOption("verified");
  await s.getByRole("button", { name: "Save assessment" }).click();
  await expect(onScreen(s, /^Marked verified/).first()).toBeVisible();
  const option = s.locator("option", { hasText: team.fullName }).first();
  await s.getByLabel("Response team").selectOption((await option.getAttribute("value"))!);
  await s.getByLabel(/Instructions for the team/).fill("Bring the rubber boat. Seniors at the second house.");
  await s.getByRole("button", { name: "Assign team" }).click();
  await expect(onScreen(s, `Assigned to ${team.fullName}.`).first()).toBeVisible();
  await expect(s.locator("img[alt^='Photograph attached']").filter({ visible: true }).first()).toBeVisible();

  // 4. The response team sees the instructions and completes the case.
  const t = await openAs(browser, testInfo, "alpha");
  await t.goto("/responder");
  await t.getByRole("link", { name: new RegExp(ref) }).filter({ visible: true }).first().click();
  const instructions = t.getByRole("region", { name: /Instructions from/ }).filter({ visible: true });
  await expect(instructions).toContainText("Bring the rubber boat");
  // Instructions come before the report and the map, so they're read first on a phone.
  const report = t.getByRole("heading", { name: "Report", exact: true }).filter({ visible: true });
  expect((await instructions.boundingBox())!.y).toBeLessThan((await report.boundingBox())!.y);
  await expect(t.getByRole("link", { name: /Directions/ }).filter({ visible: true })).toHaveAttribute("href", /google\.com\/maps/);
  await t.getByLabel(/Progress note/).fill("On site. Moving both seniors to the covered court now.");
  await t.getByRole("button", { name: "Save progress" }).click();
  await expect(onScreen(t, "Progress recorded.").first()).toBeVisible();
  await t.getByLabel(/Resolution note/).fill(`Both seniors safely moved to Landayan Covered Court (${tag}).`);
  await t.getByRole("button", { name: "Mark completed" }).click();
  await t.waitForURL(/\/responder$/);

  // 5. The resident sees the outcome, without the internal team name.
  await r.goto("/my-reports");
  await r.getByRole("link", { name: new RegExp(`reference ${ref}`) }).filter({ visible: true }).first().click();
  await expect(onScreen(r, new RegExp(`Both seniors safely moved.*${tag}`)).first()).toBeVisible({ timeout: 15_000 });
  await expect(onScreen(r, "Resolved").first()).toBeVisible();
  await expect(onScreen(r, team.fullName)).toHaveCount(0);
});

test("the installed app opens the report form without a connection", async ({ browser }, testInfo) => {
  const r = await openAs(browser, testInfo, "ana");
  await r.goto("/");
  await expect(r.getByRole("heading", { name: /^Hello,/ })).toBeVisible();
  // The service worker stores this account's screens a few seconds after sign-in.
  await expect
    .poll(() => r.evaluate(async () => !!(await caches.match("/report"))), { timeout: 30_000 })
    .toBe(true);
  await r.context().setOffline(true);
  await r.goto("/report", { waitUntil: "domcontentloaded" });
  await expect(r.getByRole("radio", { name: /Flooding/ })).toBeVisible();
  await r.context().setOffline(false);
});
