import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
test("dashboard, sign up, ledger, export, sign out and login", async ({
  page,
}) => {
  page.on("pageerror", console.error);
  await page.goto("/");
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).click();
  const fill = (label, value) => page.getByLabel(label).fill(value);
  await page.screenshot({ path: "test-results/login.jpg" });
  await click("New here? Create account");
  const email = randomUUID() + "@example.org";
  await fill("Full name", "Test member");
  async function credentials() {
    await fill("Email", email);
    await fill("Password", "TestPass456!");
  }
  await credentials();
  await click("Create account");
  await click("Add account");
  await fill("Name", "Cash");
  await fill("Opening balance", "900");
  await click("Save account");
  await click("Add transaction");
  await fill("Description", "Lunch");
  await fill("Amount", "120.25");
  await click("Save transaction");
  await expect(page.getByText("₹779.75")).toBeVisible();
  await expect(page.locator("h1")).toHaveText("Dashboard");
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: "test-results/desktop.jpg" });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: "test-results/phone.jpg" });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    390,
  );
  await page.setViewportSize({ width: 1360, height: 900 });

  await click("Transactions");
  const dl = page.waitForEvent("download");
  await click("Export CSV");
  expect((await dl).suggestedFilename()).toContain(".csv");
  await click("Sign out");

  await credentials();
  await page.locator(".welcome .primary").click();
  await expect(page.getByText("Lunch", { exact: true })).toBeVisible();
});
test("JWT isolation, record validation, budgets and month-end payment", async ({
  request,
}) => {
  const register = async () =>
    (
      await request.post("/api/auth/register", {
        data: {
          email: randomUUID() + "@example.org",
          password: "sample123",
          name: "Example",
        },
      })
    ).json();
  const headers = { Authorization: "Bearer " + (await register()).token };
  const other = { Authorization: "Bearer " + (await register()).token };
  const post = (data) => request.post("/api/items", { headers, data });
  expect((await request.get("/api/auth/stats", { headers })).status()).toBe(
    403,
  );
  expect(
    (
      await request.get("/api/items", {
        headers: { Authorization: "Bearer invalid" },
      })
    ).status(),
  ).toBe(401);
  const a = await (
    await post({ label: "Wallet", kind: "Account", amount: 0 })
  ).json();
  const url = "/api/items/" + a.id;
  expect((await request.delete(url, { headers: other })).ok()).toBeFalsy();
  expect(
    (
      await request.put(url, { headers, data: { ...a, label: "Savings" } })
    ).ok(),
  ).toBeTruthy();
  const entry = {
    account: a.id,
    kind: "Reminder",
    amount: 13.75,
    label: "Rent",
    date: "2026-01-31",
    cadence: "Monthly",
    category: "Housing",
  };
  expect((await post({ ...entry, amount: -1 })).ok()).toBeFalsy();
  const r = await (await post(entry)).json();
  const pay = () =>
    request.post("/api/items/" + r.id + "/pay?version=0", { headers });
  expect((await pay()).ok()).toBeTruthy();
  expect((await pay()).ok()).toBeFalsy();
  const rows = await (await request.get("/api/items", { headers })).json();
  expect(rows.find((x) => x.id === r.id).date).toBe("2026-02-28");
  expect(rows.filter((x) => x.kind === "Expense")).toHaveLength(1);
  expect((await request.delete(url, { headers })).ok()).toBeFalsy();
  expect(
    await (await request.get("/api/items", { headers: other })).json(),
  ).toEqual([]);
  const budget = { ...entry, kind: "Budget" };
  expect((await post(budget)).ok()).toBeTruthy();
  expect((await post(budget)).ok()).toBeFalsy();
  const goal = await (
    await post({ kind: "Goal", label: "Trip", amount: 200, saved: 10 })
  ).json();
  expect(
    (await request.delete("/api/items/" + goal.id, { headers })).ok(),
  ).toBeTruthy();
});
test("budget, goal, reminder, payment, transaction edit and removal", async ({
  page,
}) => {
  await page.goto("/");
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).click();
  const fill = (key, value) =>
    page.locator('form [name="' + key + '"]').fill(value);

  await click("New here? Create account");
  await fill("name", "Planning test");
  await fill("email", randomUUID() + "@example.org");
  await fill("password", "Planner456!");
  await click("Create account");
  await click("Add account");
  await fill("label", "Bank");
  await fill("amount", "1000");
  await click("Save account");
  await click("Budgets");
  await click("Add budget");
  await fill("amount", "100");
  await click("Save budget");
  await click("Goals");
  await click("Add goal");
  await fill("label", "Vacation");
  await fill("amount", "500");
  await fill("saved", "150");
  await click("Save goal");
  await expect(page.getByText("₹350 remaining")).toBeVisible();
  await click("Recurring");
  await click("Add reminder");
  await fill("label", "Lunch box");
  await fill("amount", "120");
  await click("Save reminder");
  page.on("dialog", (d) => d.accept());
  await click("Mark paid");
  await expect(page.getByRole("button", { name: "Mark paid" })).toBeEnabled();
  await click("Budgets");
  await expect(page.getByText("₹20 over budget")).toBeVisible();
  await click("Transactions");
  await page.getByText("Lunch box").click();
  await fill("amount", "90");
  await click("Save transaction");
  await expect(page.getByText("−₹90")).toBeVisible();
  await page.getByText("Lunch box").click();
  await click("Delete");
  await expect(page.getByText("Lunch box")).toHaveCount(0);
});
