import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";

async function open(page: Page, path: string, heading: string | RegExp): Promise<void> {
  await page.goto(path);
  await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
}

test("teacher dashboard greets the signed-in teacher", async ({ page }) => {
  await open(page, "/teacher", /Ananya/);
  await expect(page.getByText(/timetable|Check in|Present/i).first()).toBeVisible();
});

test("teacher workspace routes load", async ({ page }) => {
  await open(page, "/teacher/assignments", "My subject assignments");
  await expect(page.getByText("Mathematics", { exact: false }).first()).toBeVisible();

  await open(page, "/teacher/attendance", "My attendance");
  await expect(page.getByText(/Check in|Check out|Present|Not marked/i).first()).toBeVisible();

  await open(page, "/teacher/substitutions", "My substitutions");
  await expect(page.getByText(/cover|substitution/i).first()).toBeVisible();

  await open(page, "/teacher/leave", "Leave requests");
  await expect(page.getByRole("button", { name: /Request leave/i })).toBeVisible();

  await open(page, "/teacher/notifications", "Notifications");
  await expect(page.getByRole("button", { name: /Mark all read/ })).toBeVisible();

  await open(page, "/teacher/profile", "My profile");
  await expect(page.getByText("Employee ID", { exact: true })).toBeVisible();
  await expect(page.getByText("Sign-in details", { exact: true })).toBeVisible();
});

test("teacher workload explains effective load and fairness", async ({ page }) => {
  await open(page, "/teacher/workload", "My workload");
  await expect(page.getByText("Fairness score", { exact: false }).first()).toBeVisible();
  await expect(page.getByText("Free periods", { exact: false }).first()).toBeVisible();
  await expect(page.getByText("This month", { exact: false })).toBeVisible();
});

test("teacher timetable prints a header-only sheet", async ({ page }) => {
  await open(page, "/teacher/timetable", "My timetable");
  await expect(page.getByRole("button", { name: "Print", exact: true })).toBeEnabled();

  await page.emulateMedia({ media: "print" });
  const printBlock = page.locator(".print-only").first();
  await expect(printBlock).toContainText("Ananya Sharma");
  const display = await printBlock.evaluate((element) => getComputedStyle(element).display);
  expect(display).toBe("block");
  const shell = await page
    .locator(".print\\:hidden")
    .first()
    .evaluate((element) => getComputedStyle(element).display);
  expect(shell).toBe("none");
  await page.emulateMedia({ media: "screen" });
});

test("teacher cannot open the admin console", async ({ page }) => {
  await page.goto("/admin");
  await page.waitForURL("**/403");
  await expect(
    page.getByRole("heading", { level: 1, name: "This door is for a different role" }),
  ).toBeVisible();
});
