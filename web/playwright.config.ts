import { defineConfig, devices } from '@playwright/test'

/**
 * E2E: tự khởi động dev server trên DB riêng `e2e.db` (seed mới mỗi lần chạy) ở cổng 3301.
 *   pnpm test:e2e                 (dùng Chrome cài sẵn; đặt PW_CHANNEL=chromium nếu đã `playwright install`)
 * Lưu ý: dừng `pnpm dev` khác của cùng thư mục trước khi chạy (Next chỉ cho 1 dev server/thư mục).
 */
const PORT = 3301
export const E2E_ADMIN = { email: 'e2e-admin@example.com', password: 'E2e-Admin-Pass-2026!' }
const channel = process.env.PW_CHANNEL || 'chrome'

export default defineConfig({
  testDir: './tests/e2e',
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: 1, // chung một DB SQLite
  reporter: process.env.CI ? 'github' : [['list'], ['html', { open: 'never' }]],
  timeout: 90_000,
  expect: { timeout: 15_000 },
  use: { baseURL: `http://localhost:${PORT}`, trace: 'on-first-retry', locale: 'vi-VN' },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], channel } },
    { name: 'mobile', use: { ...devices['Pixel 7'], channel } },
  ],
  webServer: {
    command: `rm -f e2e.db e2e.db-* && pnpm seed && next dev -p ${PORT}`,
    url: `http://localhost:${PORT}/san-pham`,
    reuseExistingServer: false,
    timeout: 240_000,
    env: {
      DATABASE_URL: 'file:./e2e.db', NEXT_PUBLIC_SITE_URL: `http://localhost:${PORT}`, RATE_LIMIT_DISABLED: '1',
      SEED_ADMIN_EMAIL: E2E_ADMIN.email, SEED_ADMIN_PASSWORD: E2E_ADMIN.password, PAYLOAD_SECRET: process.env.PAYLOAD_SECRET || 'e2e-secret',
      NODE_OPTIONS: '--no-deprecation',
    },
  },
})
