import { test as setup } from "@playwright/test";
import { account, authFile, SIGNED_IN } from "./support/accounts";
import { signIn } from "./support/test";

// Sign in once per account through the real form, and save the session for the specs.
for (const key of SIGNED_IN) {
  setup(`sign in as ${key}`, async ({ page }) => {
    await signIn(page, account(key));
    await page.context().storageState({ path: authFile(key) });
  });
}
