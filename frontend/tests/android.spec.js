import { test, expect, devices } from "@playwright/test";
import { randomUUID } from "node:crypto";
const pixel = devices["Pixel 7"];
test.use({
  viewport: pixel.viewport,
  userAgent: pixel.userAgent,
  isMobile: true,
  hasTouch: true,
  deviceScaleFactor: 1,
});

test("Android Chrome · manifest, offline recovery and no cached API records", async ({
  page,
  context,
}) => {
  await page.goto("/");
  const manifest = await page.evaluate(
    async () =>
      await (
        await fetch(document.querySelector('link[rel="manifest"]').href)
      ).json(),
  );
  expect(manifest.display).toBe("standalone");
  for (const icon of manifest.icons) {
    expect(
      await page.evaluate(async (url) => {
        const img = new Image();
        img.src = url;
        await img.decode();
        return img.naturalWidth;
      }, icon.src),
    ).toBe(parseInt(icon.sizes));
  }
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  expect(
    await page.evaluate(async () => {
      const c = await caches.open("tabmates-offline-v1");
      return (await c.keys()).map((r) => new URL(r.url).pathname);
    }),
  ).toEqual(["/offline.html"]);
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByText("Reconnect to see your expenses")).toBeVisible();
  await context.setOffline(false);
  await page.getByText("Try again").tap();
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
});

test("Android Chrome · touch navigation, sharing, bill and narrow-screen layouts", async ({
  page,
}) => {
  const tap = (name) => page.getByRole("button", { name, exact: true }).tap();
  const fill = (name, v) => page.getByLabel(name, { exact: true }).fill(v);
  const fit = async () =>
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBeTruthy();
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "share", {
      value: async (data) => {
        window.shared = data.text;
      },
    });
  });
  await page.goto("/");
  await tap("New here? Create account");
  await fill("Full name", "Diya");
  await fill("Email", randomUUID() + "@example.org");
  await fill("Password", "MobilePass456!");
  await tap("Create account");
  await tap("Groups");
  await tap("New group");
  await fill("Group name", "Weekend trip");
  await fill("Friends’ names (optional)", "Asha, Jo");
  await tap("Create group");
  await tap("Add bill");
  await fill("What was it for?", "Picnic");
  await fill("Bill total", "900");
  await tap("Save shared expense");
  await expect(page.getByText("Asha owes Diya")).toBeVisible();
  await tap("People");
  await tap("Invite Jo");
  await tap("Share invitation");
  expect(await page.evaluate(() => window.shared)).toContain(
    "Join Weekend trip",
  );
  await tap("Close");
  await tap("Balances");
  for (const width of [320, 360, 412]) {
    await page.setViewportSize({ width, height: 820 });
    await fit();
  }
  await page.evaluate(()=>window.scrollTo(0,0));
  await page.waitForTimeout(350);
  await page.screenshot({ path: "test-results/android-groups.png" });
  await tap("Home");
  await tap("Add account");
  await fill("Name", "Bank");
  await page.locator("[name=amount]").fill("2500");
  await tap("Save account");
  await tap("Add transaction");
  await fill("Description", "Lunch");
  await page.locator("[name=amount]").fill("125");
  await tap("Save transaction");
  await expect(page.getByText("₹2,375", { exact: true })).toBeVisible();
  await page.screenshot({ path: "test-results/android-home.png" });
  await tap("Activity");
  await expect(page.getByText("Lunch", { exact: true })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
  await tap("More");
  await tap("Budgets");
  await expect(page.getByRole("heading", { name: "Budgets" })).toBeVisible();
  await tap("Reports");
  for (const width of [320, 360, 412]) {
    await page.setViewportSize({ width, height: 800 });
    await fit();
  }
  await page.setViewportSize({ width: 820, height: 390 });
  await fit();
  await tap("Menu");
  await tap("Sign out");
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
});
