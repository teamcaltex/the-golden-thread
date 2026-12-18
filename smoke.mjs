import { chromium } from "playwright";
import assert from "node:assert/strict";

const base =
  process.env.IZYA_TEST_URL ??
  process.env.GOLDEN_THREAD_TEST_URL ??
  "http://localhost:3086";
const browser = await chromium.launch({ channel: "chrome" });

try {
  for (const width of [1440, 390]) {
    const page = await browser.newPage({ viewport: { width, height: 900 } });
    const failures = [];
    page.on("pageerror", (error) => failures.push(error.message));
    const preferences = {
      cart: { "saved-product": 2 },
      saved: ["saved-product"],
    };
    await page.addInitScript((value) => {
      if (!localStorage.getItem("izya-preferences")) {
        localStorage.setItem(
          "golden-thread-preferences",
          JSON.stringify(value),
        );
      }
    }, preferences);

    await page.goto(base);
    await page.getByRole("heading", { name: /woven in tradition/i }).waitFor();
    assert.equal(await page.title(), "Izya • By Caltex");
    for (const landmark of ["banner", "contentinfo"]) {
      await page
        .getByRole(landmark)
        .getByRole("link", { name: "Izya BY CALTEX" })
        .waitFor();
    }
    await page.waitForFunction(() => localStorage.getItem("izya-preferences"));
    assert.deepEqual(
      await page.evaluate(() =>
        JSON.parse(localStorage.getItem("izya-preferences")),
      ),
      preferences,
    );
    assert.equal(
      await page.evaluate(() =>
        localStorage.getItem("golden-thread-preferences"),
      ),
      null,
    );
    await page.getByRole("button", { name: "Next campaign" }).click();
    await page.getByText("The Wedding Edit", { exact: true }).waitFor();
    await page.getByRole("button", { name: "Shopping bag" }).click();
    await page.getByText("Your bag is empty.").waitFor();
    await page.getByRole("button", { name: "Close" }).click();

    if (width < 700) {
      await page.getByRole("button", { name: "Menu" }).click();
      await page
        .getByRole("dialog")
        .getByRole("link", { name: "Account" })
        .click();
    } else {
      await page
        .getByRole("banner")
        .getByRole("link", { name: "Account" })
        .click();
    }
    await page.getByRole("heading", { name: "Your account" }).waitFor();

    await page.goto(base + "/admin");
    await page.getByRole("heading", { name: "Store admin" }).waitFor();
    assert.equal(
      await page.getByText("Visible products", { exact: true }).count(),
      0,
    );
    assert.equal(
      await page.getByRole("button", { name: "Adjust stock" }).count(),
      0,
    );
    const signIn = page.getByRole("button", { name: "Sign in", exact: true });
    if (await signIn.count()) {
      await page.getByLabel("Email").fill("unknown-user@example.invalid");
      await page.getByLabel("Password").fill("An-invalid-test-password");
      await signIn.click();
      await page
        .getByText("Couldn’t sign in. Check your email and password.")
        .waitFor();
    } else {
      await page
        .getByText("Store administration is temporarily unavailable.")
        .waitFor();
    }

    await page.goto(base + "/#Checkout");
    await page
      .getByRole("heading", { name: "Checkout is currently unavailable" })
      .waitFor();
    assert.equal(await page.locator("main form").count(), 0);
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    assert.deepEqual(failures, []);
    console.log(
      `Storefront, disabled checkout and unauthenticated admin passed at ${width}px.`,
    );
    await page.close();
  }
} finally {
  await browser.close();
}
