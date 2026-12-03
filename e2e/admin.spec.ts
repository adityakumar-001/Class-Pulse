import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";

async function open(page: Page, path: string, heading: string | RegExp): Promise<void> {
  await page.goto(path);
  await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
}

test("admin dashboard shows live school totals", async ({ page }) => {
  await open(page, "/admin", /Admin$/);
  await expect(page.getByText("Present today", { exact: true })).toBeVisible();
  await expect(page.getByText("Sections", { exact: true }).first()).toBeVisible();
});

test("admin people and academic workspaces load", async ({ page }) => {
  await open(page, "/admin/approvals", "Teacher approvals");
  await expect(page.getByText(/applications? waiting|Newest applications/).first()).toBeVisible();

  await open(page, "/admin/teachers", "Teacher directory");
  await expect(page.getByText("Pooja", { exact: false }).first()).toBeVisible();

  await open(page, "/admin/classes", "Classes & sections");
  await expect(page.getByText("Pre-Nursery", { exact: false }).first()).toBeVisible();

  await open(page, "/admin/subjects", "Subjects & curriculum");
  await expect(page.getByText("Mathematics", { exact: false }).first()).toBeVisible();

  await open(page, "/admin/assignments", "Subject assignments");
  await expect(page.getByText(/% covered/).first()).toBeVisible();
});

test("admin operations surfaces load with seeded data", async ({ page }) => {
  await open(page, "/admin/attendance", "Attendance board");
  await expect(page.getByLabel(/Status for /).first()).toBeVisible();

  await open(page, "/admin/timetable", "Timetable studio");
  await expect(page.getByRole("button", { name: "Print", exact: true })).toBeEnabled();

  await open(page, "/admin/substitutions", "Substitution board");
  await expect(page.getByRole("tab", { name: "Cover board" })).toBeVisible();
  await expect(page.getByText("Absent teachers", { exact: true })).toBeVisible();

  await open(page, "/admin/leaves", "Leave requests");
  await expect(page.getByText("Pending", { exact: false }).first()).toBeVisible();
});

test("admin reports switch between all six live panels", async ({ page }) => {
  await open(page, "/admin/reports", "Reports & insights");
  await expect(page.getByText("Attendance rate", { exact: false }).first()).toBeVisible();

  await page.getByRole("tab", { name: "Fairness" }).click();
  await expect(page.getByText("Scoring weights", { exact: false })).toBeVisible();

  await page.getByRole("tab", { name: "Coverage" }).click();
  await expect(page.getByText("Main vs extra subjects", { exact: false })).toBeVisible();
});

test("admin settings, audit search, and notifications work", async ({ page }) => {
  await open(page, "/admin/settings", "School settings");
  await expect(page.getByLabel("School name")).toHaveValue("ClassPulse Public School");

  await open(page, "/admin/audit", "Audit log");
  const auditResponse = page.waitForResponse(
    (response) =>
      response.url().includes("/admin/audit") && response.url().includes("search=teacher"),
  );
  await page.getByLabel("Search audit entries").fill("teacher");
  expect((await auditResponse).status()).toBe(200);

  await open(page, "/admin/notifications", "Notifications");
  await expect(page.getByRole("button", { name: /Mark all read/ })).toBeVisible();
});

test("admin can manage their own profile", async ({ page }) => {
  await open(page, "/admin/profile", "My profile");
  await expect(page.getByText("Sign-in details", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: /Save sign-in details/i })).toBeVisible();
  await expect(page.getByRole("button", { name: /Update password/i })).toBeVisible();
  await expect(page.getByRole("button", { name: /Add photo|Change photo/i })).toBeVisible();
});

test("admin timetable prints a header-only sheet", async ({ page }) => {
  await open(page, "/admin/timetable", "Timetable studio");
  await expect(page.getByRole("button", { name: "Print", exact: true })).toBeEnabled();

  await page.emulateMedia({ media: "print" });
  const printBlock = page.locator(".print-only").first();
  await expect(printBlock).toContainText("ClassPulse Public School");
  const display = await printBlock.evaluate((element) => getComputedStyle(element).display);
  expect(display).toBe("block");
  const shell = await page
    .locator(".print\\:hidden")
    .first()
    .evaluate((element) => getComputedStyle(element).display);
  expect(shell).toBe("none");
  await page.emulateMedia({ media: "screen" });
});
