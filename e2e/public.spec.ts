import { account } from "./support/accounts";
import { expect, expectNoSideways, test } from "./support/test";

test.describe("signed out", () => {
  test("a visit goes to sign-in, and staff pages ask to sign in first", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/login/);
    await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
    await expectNoSideways(page);

    await page.goto("/admin");
    await expect(page).toHaveURL(/\/login\?next=%2Fadmin/);
  });

  test("a wrong password shows an error and stays on sign-in", async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel("Email").fill(account("ana").email);
    await page.getByLabel("Password", { exact: true }).fill("not-the-password");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByRole("alert").filter({ visible: true }).first()).toBeVisible();
    await expect(page).toHaveURL(/\/login/);
  });

  test("the sign-up form and privacy notice open", async ({ page }) => {
    await page.goto("/signup");
    await expect(page.getByRole("heading", { name: "Create a resident account" })).toBeVisible();
    await expectNoSideways(page);
    await page.goto("/privacy");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expectNoSideways(page);
  });
});
