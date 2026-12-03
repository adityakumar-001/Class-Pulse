import { test as base, expect } from "@playwright/test";

const stateByProject: Record<string, string> = {
  admin: "playwright/.auth/admin.json",
  teacher: "playwright/.auth/teacher.json",
};

/**
 * Refresh tokens rotate on every boot. Persist the rotated cookie after each
 * test so the next context starts from valid storage state. Tests must stay
 * sequential (workers: 1) for this to be race-free.
 */
export const test = base.extend({
  _syncAuthState: [
    async ({ context }, use, testInfo) => {
      await use();
      const statePath = stateByProject[testInfo.project.name];
      if (statePath) {
        await context.storageState({ path: statePath });
      }
    },
    { auto: true },
  ],
});

export { expect };
