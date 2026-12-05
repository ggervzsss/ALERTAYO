import { expect, expectNavPlacement, expectNoSideways, onScreen, signedInAs, test } from "./support/test";

test.describe("city operations", () => {
  signedInAs("city");

  test("dashboard, accounts, advisories and centers", async ({ page }) => {
    await page.goto("/admin");
    await expect(page.getByRole("heading", { name: "Incident dashboard" })).toBeVisible();
    await expect(onScreen(page, /AT-\d{4}-\d{5}/).first()).toBeVisible();
    await expect(page.getByRole("group", { name: "Quick filters" }).filter({ visible: true })).toBeVisible();
    await expectNoSideways(page);

    await page.goto("/admin/accounts");
    await expect(page.getByRole("heading", { name: "Staff accounts" })).toBeVisible();
    await expect(onScreen(page, "team.alpha@alert-tayo.vercel.app").first()).toBeVisible();
    await expect(page.getByRole("heading", { name: /^Response teams/ }).filter({ visible: true })).toBeVisible();
    // Accounts are a list, not a wide table: nothing to scroll sideways on a phone.
    await expectNoSideways(page);

    await page.goto("/admin/advisories");
    await expect(page.getByRole("heading", { name: "Manage advisories" })).toBeVisible();
    await page.getByRole("region", { name: /^Current/ }).filter({ visible: true }).getByRole("link").first().click();
    await expect(page.getByRole("button", { name: "Issue update or correction" }).filter({ visible: true })).toBeVisible();

    await page.goto("/admin/centers");
    await expect(page.getByRole("heading", { name: "Evacuation centers", level: 1 })).toBeVisible();
    await expect(page.getByRole("button", { name: /Update occupancy and supplies/ }).first()).toBeVisible();
    await expectNoSideways(page);
  });

  test("navigation: bottom bar on phones, sidebar on desktop", async ({ page, isPhone }) => {
    await page.goto("/admin");
    await expect(page.getByRole("heading", { name: "Incident dashboard" })).toBeVisible();
    const nav = page.getByRole("navigation", { name: "Operations" }).filter({ visible: true });
    await expect(nav).toHaveCount(1);
    if (isPhone) await expectNavPlacement(page, true, "Operations");
    else expect((await nav.boundingBox())!.x).toBeLessThan(300);
  });
});

test.describe("console layout", () => {
  signedInAs("city");

  test("every page title starts at the same left edge", async ({ page }) => {
    const edges = new Set<number>();
    for (const path of ["/admin", "/admin/desk", "/admin/map", "/admin/advisories", "/admin/centers", "/admin/accounts", "/account"]) {
      await page.goto(path);
      const h1 = page.locator("main h1").filter({ visible: true }).first();
      await expect(h1).toBeVisible();
      edges.add(Math.round((await h1.boundingBox())!.x));
    }
    expect([...edges]).toHaveLength(1);
  });

  test("my account: details, profile and password on one page", async ({ page, isPhone }) => {
    await page.goto("/account");
    await expect(page.getByRole("heading", { name: "My account", level: 1 })).toBeVisible();
    await expect(page.getByLabel("Full name")).toHaveValue("City Operations Desk");
    await expect(page.getByRole("button", { name: "Save changes" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Change password" })).toBeVisible();
    // On a large screen Sign out lives in the sidebar only.
    await expect(page.locator("main").getByRole("button", { name: "Sign out" })).toBeVisible({ visible: isPhone });
    await expectNoSideways(page);
  });
});

test.describe("barangay operations", () => {
  signedInAs("landayan");

  test("updates its own evacuation center", async ({ page }) => {
    await page.goto("/admin/centers");
    // Its own centers come first with an Update action; other barangays' are for reference only.
    const own = page.getByRole("region", { name: /^In Landayan/ }).filter({ visible: true });
    const others = page.getByRole("region", { name: /^Other barangays/ }).filter({ visible: true });
    await expect(own.getByRole("button", { name: /Update occupancy and supplies/ }).first()).toBeVisible();
    await expect(others.getByRole("listitem").first()).toBeVisible();
    await expect(others.getByRole("button", { name: /Update/ })).toHaveCount(0);
    const center = own.getByRole("listitem").filter({ hasText: "Landayan Covered Court" });
    await center.getByRole("button", { name: /Update occupancy and supplies/ }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await dialog.getByLabel(/Current occupancy/).fill("40");
    await dialog.getByRole("button", { name: /Save/ }).click();
    await expect(dialog).toBeHidden();
    await expect(center).toContainText("110 spaces left");
  });
});

test.describe("response team", () => {
  signedInAs("alpha");

  test("lands on assignments", async ({ page, isPhone }) => {
    await page.goto("/responder");
    await expect(page.getByRole("heading", { name: "My assignments" })).toBeVisible();
    await expectNavPlacement(page, isPhone);
    await expectNoSideways(page);
  });
});
