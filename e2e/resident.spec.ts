import { expect, expectNavPlacement, expectNoSideways, onScreen, signedInAs, test } from "./support/test";

signedInAs("ana");

test("home: greeting, preparedness guides and hotlines", async ({ page, isPhone }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Hello, Ana" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Be prepared" })).toBeVisible();
  await expect(onScreen(page, "Emergency hotlines").first()).toBeVisible();
  await expectNavPlacement(page, isPhone);
  await expectNoSideways(page);

  await page.getByRole("link", { name: /Go-bag checklist/ }).click();
  await expect(page.getByRole("heading", { name: "Go-bag checklist" })).toBeVisible();
  // Ticks are kept on this phone.
  const first = page.getByRole("checkbox").first();
  await first.check();
  await page.reload();
  await expect(page.getByRole("checkbox").first()).toBeChecked();
  await expectNoSideways(page);
});

test("advisories: a card opens the full advisory", async ({ page }) => {
  await page.goto("/advisories");
  await expect(page.getByRole("heading", { name: "Advisories", level: 1 })).toBeVisible();
  const cards = page.getByRole("main").getByRole("link").filter({ visible: true });
  await expect(cards.first()).toBeVisible();
  const title = (await cards.first().textContent())!.trim();
  await cards.first().click();
  await expect(page.getByRole("heading", { name: title })).toBeVisible();
  await expect(onScreen(page, "For life-threatening emergencies, call 911.")).toBeVisible();
  await expectNoSideways(page);
});

test("evacuation centers: open centers first, one status line, supplies folded away", async ({ page }) => {
  await page.goto("/centers");
  await expect(page.getByRole("heading", { name: "Evacuation centers", level: 1 })).toBeVisible();
  const items = page.getByRole("main").getByRole("listitem").filter({ has: page.getByRole("heading", { level: 3 }) });
  await expect(items.first()).toContainText("Landayan Covered Court");
  await expect(items.first()).toContainText("Open");
  await expect(items.first()).toContainText(/\d+ spaces left/);
  await expect(items.last()).toContainText("Closed");

  const supplies = items.first().getByText("Supplies and needs");
  await expect(items.first().getByText("Hygiene kits").first()).toBeHidden();
  await supplies.click();
  await expect(items.first().getByText("Running low")).toBeVisible();
  await expectNoSideways(page);

  await page.getByRole("link", { name: "Back to map" }).click();
  await expect(page).toHaveURL(/\/map$/);
});

test("map: shows the map and a link to the centers list", async ({ page }) => {
  await page.goto("/map");
  await expect(page.getByRole("region", { name: /Map of evacuation centers/ }).or(page.getByLabel(/Map of evacuation centers/))).toBeVisible();
  await expectNoSideways(page);
});

test("my reports: progress per report, detail with updates", async ({ page }) => {
  await page.goto("/my-reports");
  await expect(page.getByRole("heading", { name: "My reports", level: 1 })).toBeVisible();
  const resolved = page.getByRole("link", { name: /Flooding/ }).filter({ visible: true });
  await expect(resolved.first()).toBeVisible();
  await expect(onScreen(page, "Resolved").first()).toBeVisible();
  await expectNoSideways(page);

  await resolved.first().click();
  await expect(page.getByRole("heading", { name: "Report", level: 1 })).toBeVisible();
  await expect(onScreen(page, /^Reference AT-\d{4}-\d{5}/)).toBeVisible();
  await expect(page.getByRole("heading", { name: "Updates" })).toBeVisible();
  // What the person reported is folded away until asked for.
  await page.getByText("What you reported").click();
  await expect(onScreen(page, /Knee-deep water|ankle-deep/).first()).toBeVisible();
  await expectNoSideways(page);
});

test("report form: checks the category before going on", async ({ page }) => {
  await page.goto("/report");
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(onScreen(page, "Choose what kind of incident this is.")).toBeVisible();
  await page.getByRole("radio", { name: /Other/ }).check();
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(page.getByLabel(/What is happening/)).toBeVisible();
  await expectNoSideways(page);
});

test("my account: profile and password on their own pages, no preparedness link", async ({ page }) => {
  await page.goto("/account");
  await expect(page.getByRole("heading", { name: "My account", level: 1 })).toBeVisible();
  await expect(page.getByRole("link", { name: /Preparedness guide/ })).toHaveCount(0);
  await page.getByRole("link", { name: /Edit profile/ }).click();
  await expect(page.getByRole("heading", { name: "Edit profile" })).toBeVisible();
  await expect(page.getByLabel(/Mobile number/)).toHaveValue(/0917/);
  await page.goto("/account/security");
  await expect(page.getByRole("heading", { name: "Password and security" })).toBeVisible();
  await expectNoSideways(page);
});

test("staff pages send a resident home", async ({ page }) => {
  await page.goto("/admin");
  await expect(page).toHaveURL((u) => u.pathname === "/");
});
