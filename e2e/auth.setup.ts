import fs from "node:fs";
import { test as setup, expect, type Page } from "@playwright/test";

const adminState = "playwright/.auth/admin.json";
const teacherState = "playwright/.auth/teacher.json";

async function signIn(
  page: Page,
  email: string,
  password: string,
  expectedPath: string,
): Promise<void> {
  await page.goto("/login");
  await page.getByLabel("Email or mobile number", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.waitForURL((url) => url.pathname.startsWith(expectedPath));
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
}

setup("authenticate admin", async ({ page }) => {
  fs.mkdirSync("playwright/.auth", { recursive: true });
  await signIn(
    page,
    process.env.E2E_ADMIN_EMAIL ?? "admin@classpulse.school",
    process.env.E2E_ADMIN_PASSWORD ?? "Admin@12345",
    "/admin",
  );
  await page.context().storageState({ path: adminState });
});

setup("authenticate teacher", async ({ page }) => {
  await signIn(
    page,
    process.env.E2E_TEACHER_EMAIL ?? "ananya.sharma@classpulse.school",
    process.env.E2E_TEACHER_PASSWORD ?? "Teacher@12345",
    "/teacher",
  );
  await page.context().storageState({ path: teacherState });
});
