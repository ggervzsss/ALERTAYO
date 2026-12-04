import { test as base, expect, type Page, type TestInfo } from "@playwright/test";
import { authFile, LOCAL_TEST_PASSWORD, type SignedInKey, type TestAccount } from "./accounts";

/**
 * `test` with an automatic check that the page threw no uncaught errors, plus
 * `isPhone` for the phone project.
 */
export const test = base.extend<{ pageErrors: string[]; isPhone: boolean }>({
  pageErrors: [
    async ({ page }, provide) => {
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      await provide(errors);
      expect(errors, "uncaught errors in the page").toEqual([]);
    },
    { auto: true },
  ],
  isPhone: async ({}, provide, testInfo) => {
    await provide(testInfo.project.name === "mobile");
  },
});

export { expect };

/** Use a saved session from e2e/auth.setup.ts for every test in the file. */
export function signedInAs(key: SignedInKey) {
  test.use({ storageState: authFile(key) });
}

export async function signIn(page: Page, account: TestAccount) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(account.email);
  await page.getByLabel("Password", { exact: true }).fill(LOCAL_TEST_PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/login"), { timeout: 20_000 });
}

/** Cache Components keeps earlier pages in the DOM, hidden: only match what is on screen. */
export function onScreen(page: Page, text: string | RegExp) {
  return page.getByText(text).filter({ visible: true });
}

export async function expectNoSideways(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow, "page scrolls sideways").toBeLessThanOrEqual(1);
}

/** The visible main navigation: a bottom bar on phones, a top bar on desktop. */
export async function expectNavPlacement(page: Page, isPhone: boolean, label = "Main") {
  const nav = page.getByRole("navigation", { name: label }).filter({ visible: true });
  await expect(nav).toHaveCount(1);
  const box = await nav.boundingBox();
  const vh = page.viewportSize()!.height;
  if (isPhone) expect(box!.y + box!.height).toBeGreaterThan(vh - 4);
  else expect(box!.y).toBeLessThan(vh / 2);
}

export function stamp(testInfo: TestInfo) {
  return `${testInfo.project.name}-${Date.now().toString(36)}`;
}
