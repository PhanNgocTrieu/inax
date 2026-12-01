import { expect, test } from '@playwright/test'
import { E2E_ADMIN } from '../../playwright.config'
import { login } from '../helpers/login'

test.describe('Quản trị', () => {
    test.skip(({ isMobile }) => isMobile, 'Kiểm thử admin trên desktop')

    test('đăng nhập thấy bảng điều khiển bán hàng và danh sách đơn', async ({ page }) => {
        await login(page, E2E_ADMIN)
        await expect(page.locator('.gh-kpi')).toHaveCount(4)
        await page.goto('/admin/collections/orders')
        await expect(page.getByRole('heading', { name: 'Đơn hàng' })).toBeVisible()
    })

    test('tạo báo giá B2B, khách chấp nhận ⇒ có đơn đặt cọc', async ({ page, request }) => {
        await login(page, E2E_ADMIN)
        const token = (await page.context().cookies()).find(
            (c) => c.name === 'payload-token',
        )?.value
        const res = await request.post('/api/quotes', {
            headers: { Authorization: `JWT ${token}` },
            data: {
                customerName: 'Cty E2E',
                customerPhone: '0905000444',
                status: 'sent',
                discountPercent: 10,
                items: [{ product: 1, qty: 50 }],
            },
        })
        expect(res.ok()).toBeTruthy()
        const { doc } = await res.json()
        expect(doc.items[0].qty).toBe(50.4) // 35 boxes × 1.44 m²
        const link = new URL(doc.link)
        await page.goto(link.pathname + link.search)
        await expect(page.getByText(`Báo giá cho Cty E2E`)).toBeVisible()
        await page.getByRole('button', { name: /Chấp nhận báo giá/ }).click()
        await page.waitForURL(/\/dat-hang\/GH\d{10}/)
        await expect(page.getByText('Chuyển khoản tiền cọc')).toBeVisible()
    })
})
