import type { Page } from '@playwright/test';

export const PHONE = { width: 375, height: 740 };
export const DESKTOP = { width: 1280, height: 800 };

// Tuesday 12 January 2027, during recess, on the school's clock.
export const SCHOOL_TIME = '2027-01-12T10:05:00-08:00';

export async function open(page: Page, path: string, when = SCHOOL_TIME) {
  await page.clock.setFixedTime(new Date(when));
  await page.goto(path);
}
