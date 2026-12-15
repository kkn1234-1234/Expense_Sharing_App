import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { divide, projection, increases } from "../src/planning.js";

test("split cents, monthly anchors, payday boundary and price comparisons", () => {
  expect(divide(10, [1, 1, 1])).toEqual([3.34, 3.33, 3.33]);
  expect(divide(10, [1, 3])).toEqual([2.5, 7.5]);
  expect(divide(10, [0, 3])).toEqual([]);
  const bill = { cadence: "Monthly", date: "2026-01-31", amount: 10 };
  const plan = projection(100, [bill], "2026-02-01", "2026-04-01", 5, 6);
  expect(plan.pending.map((r) => r.date)).toEqual([
    "2026-01-31",
    "2026-02-28",
    "2026-03-31",
  ]);
  expect(plan.remaining).toBe(59);
  expect(plan.daily).toBe(1);
  expect(
    projection(
      50,
      [{ ...bill, cadence: "Weekly" }],
      "2026-01-31",
      "2026-02-07",
      0,
      0,
    ).remaining,
  ).toBe(40);
  const prior = {
    label: "Wifi",
    amount: 20,
    category: "Bills",
    account: "A",
    date: "2026-02-01",
  };
  const next = { ...prior, amount: 24, date: "2026-03-01" };
  expect(increases([prior, next])).toHaveLength(1);
  expect(increases([prior, { ...next, account: "B" }])).toHaveLength(0);
});
test("USD onboarding, split, conversion, duplicate check, forecast and reports", async ({
  page,
}) => {
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).click();
  const fill = (label, value) => page.getByLabel(label).fill(value);
  await page.goto("/");
  await click("New here? Create account");
  await fill("Full name", "Sam");
  await fill("Email", randomUUID() + "@example.org");
  await fill("Password", "TestPass456!");
  await page.locator("[name=currency]").selectOption("USD");
  await page.locator("[name=zone]").selectOption("America/New_York");
  await click("Create account");
  await expect(page.getByText("Welcome, Sam.")).toBeVisible();
  await page.screenshot({ path: "test-results/start.jpg" });
  await click("Add account");
  await fill("Name", "Bank");
  await fill("Opening balance", "500");
  await click("Save account");
  await click("Split a bill");
  await fill("Bill total", "60");
  await fill("Shares 2", "2");
  await click("Review my share · $20");
  await click("Save transaction");
  await expect(page.getByText("$480", { exact: true })).toBeVisible();
  await click("Add transaction");
  await fill("Description", "Train");
  await click("Enter a foreign receipt");
  await fill("Receipt amount", "10");
  await fill("1 EUR equals", "1.25");
  await click("Use $12.5");
  await click("Save transaction");
  await expect(page.getByText("$467.5", { exact: true })).toBeVisible();
  await click("Add transaction");
  await fill("Description", "Train");
  await fill("Amount", "12.5");
  const duplicate = page.waitForEvent("dialog");
  const save = click("Save transaction");
  const prompt = await duplicate;
  expect(prompt.message()).toContain("matching entry");
  await prompt.dismiss();
  await save;
  await click("Close");
  await click("Plan to payday");
  await fill("Keep untouched", "100");
  await fill("What if", "500");
  await expect(page.getByText("Shortfall before payday")).toBeVisible();
  await click("Close");
  await click("Spending calendar");
  await expect(page.getByText("Price watch")).toBeVisible();
  await page.setViewportSize({ width: 375, height: 812 });
  await page.screenshot({ path: "test-results/reports.jpg", fullPage: true });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    375,
  );
});
