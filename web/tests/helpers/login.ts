import { expect, type Page } from '@playwright/test'

/** Log in to the admin panel through the login form */
export async function login(page: Page, user: { email: string; password: string }) {
    await page.goto('/admin/login')
    await page.fill('input[name="email"]', user.email)
    await page.fill('input[name="password"]', user.password)
    await page.click('button[type="submit"]')
    await page.waitForURL(/\/admin$/)
    await expect(page.locator('.gh-dash')).toBeVisible()
}
