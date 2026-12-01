import { defineConfig, devices } from '@playwright/test'

/**
 * E2E: starts its own dev server on a separate DB `data/e2e.db` (freshly seeded on every run) on port 3301.
 *   pnpm test:e2e                 (uses the installed Chrome; set PW_CHANNEL=chromium after `playwright install`)
 * Note: stop any other `pnpm dev` in the same folder first (Next allows only 1 dev server per folder).
 */
const PORT = 3301
export const E2E_ADMIN = { email: 'e2e-admin@example.com', password: 'E2e-Admin-Pass-2026!' }
const channel = process.env.PW_CHANNEL || 'chrome'

export default defineConfig({
    testDir: './tests/e2e',
    forbidOnly: !!process.env.CI,
    retries: process.env.CI ? 2 : 0,
    workers: 1, // shared SQLite DB
    reporter: process.env.CI ? 'github' : [['list'], ['html', { open: 'never' }]],
    timeout: 90_000,
    expect: { timeout: 15_000 },
    use: { baseURL: `http://localhost:${PORT}`, trace: 'on-first-retry', locale: 'vi-VN' },
    projects: [
        { name: 'desktop', use: { ...devices['Desktop Chrome'], channel } },
        { name: 'mobile', use: { ...devices['Pixel 7'], channel } },
    ],
    webServer: {
        command: `mkdir -p data && rm -f data/e2e.db data/e2e.db-* && pnpm seed && next dev -p ${PORT}`,
        url: `http://localhost:${PORT}/san-pham`,
        reuseExistingServer: false,
        timeout: 240_000,
        env: {
            DATABASE_URL: 'file:./data/e2e.db',
            NEXT_PUBLIC_SITE_URL: `http://localhost:${PORT}`,
            RATE_LIMIT_DISABLED: '1',
            SEED_ADMIN_EMAIL: E2E_ADMIN.email,
            SEED_ADMIN_PASSWORD: E2E_ADMIN.password,
            PAYLOAD_SECRET: process.env.PAYLOAD_SECRET || 'e2e-secret',
            NODE_OPTIONS: '--no-deprecation',
        },
    },
})
