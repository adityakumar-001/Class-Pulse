import { expect, test } from "@playwright/test";

test("landing page offers the shared sign-in door", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByRole("link", { name: /sign in/i }).first()).toBeVisible();
});

test("an unauthenticated admin route redirects to login", async ({ page }) => {
  await page.goto("/admin");
  await page.waitForURL("**/login");
  await expect(page.getByText("Welcome back")).toBeVisible();
});

test("invalid credentials are rejected without entering the workspace", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email address", { exact: true }).fill("admin@classpulse.school");
  await page.getByLabel("Password", { exact: true }).fill("NotThePassword1!");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();

  await expect(page.getByRole("alert")).toBeVisible();
  await expect(page).toHaveURL(/\/login$/);
});
