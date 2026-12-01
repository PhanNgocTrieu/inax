import { expect, test, type Page } from '@playwright/test'

const PDP = '/san-pham/gach-terrazzo-venezia-60x60'
const isMobile = (page: Page) => (page.viewportSize()?.width || 1280) < 720

test.describe('Mua hàng', () => {
    test('tìm kiếm không dấu dẫn tới trang sản phẩm', async ({ page }) => {
        await page.goto('/')
        await page.getByRole('button', { name: 'Tìm kiếm' }).click()
        await page.getByLabel('Từ khóa').fill('terrazzo venezia')
        await page.locator('.sr-item').first().click()
        await expect(page).toHaveURL(/gach-terrazzo-venezia/)
        await expect(page.getByRole('heading', { level: 1 })).toHaveText('Gạch Terrazzo Venezia')
    })

    test('máy tính diện tích → giỏ → sửa số lượng → đặt hàng chuyển khoản', async ({ page }) => {
        await page.goto(PDP)
        await page.locator('.calc input').fill('25')
        await expect(page.locator('.calc__out')).toContainText('19 hộp')
        await page.locator('.buy .btn--primary').click()
        await expect(page.locator('.drawer--right')).toHaveClass(/is-open/)
        await page.goto('/gio-hang')
        const qty = page.locator('.cart-table .qty input').first()
        await qty.fill('30')
        await qty.press('Enter')
        await expect(page.locator('.cart-table .qty input').first()).toHaveValue('30,24')
        await expect(page.locator('.cart-table')).toContainText('21 hộp')

        await page.goto('/thanh-toan')
        await page.fill('input[name=name]', 'Khách E2E')
        await page.fill('input[name=phone]', '0905 000 111')
        await page.locator('label.rc', { hasText: 'Nhận tại showroom' }).click()
        await page.locator('label.rc', { hasText: 'Chuyển khoản ngân hàng' }).click()
        await page.check('input[name=agree]')
        if (isMobile(page)) await expect(page.locator('.co-sticky')).toBeVisible()
        await page.locator('.summary button[form=coForm]').click()
        await page.waitForURL(/\/dat-hang\/GH\d{10}\?t=/)
        await expect(page.getByText('Chuyển khoản để hoàn tất')).toBeVisible()
        await expect(page.locator('.timeline .on')).toHaveCount(1)
    })

    test('VNPAY (cổng mô phỏng): thất bại rồi thanh toán lại thành công', async ({ page }) => {
        await page.goto(PDP)
        await page.locator('.buy .btn--primary').click()
        await page.goto('/thanh-toan')
        await page.fill('input[name=name]', 'Khách Ví')
        await page.fill('input[name=phone]', '0905000222')
        await page.selectOption('select[name=province]', { index: 1 })
        await page.fill('input[name=ward]', 'Hòa Xuân')
        await page.fill('input[name=address]', '1 Đường số 1')
        await page
            .locator('label.rc')
            .filter({ has: page.locator('b', { hasText: /^VNPAY$/ }) })
            .click()
        await page.check('input[name=agree]')
        await page.locator('.summary button[form=coForm]').click()
        await page.waitForURL(/thanh-toan\/mo-phong/)
        await page.getByRole('button', { name: 'Giả lập thất bại' }).click()
        await expect(
            page.getByRole('heading', { name: 'Thanh toán chưa thành công' }),
        ).toBeVisible()
        const url = page.url(),
            [, code] = url.match(/dat-hang\/(GH\d+)\?t=(\w+)/)!
        const t = new URL(url).searchParams.get('t')
        await page.goto(`/thanh-toan/mo-phong?code=${code}&t=${t}&provider=vnpay`)
        await page.getByRole('button', { name: /Thanh toán thành công/ }).click()
        await expect(page.getByRole('heading', { name: /thanh toán thành công/ })).toBeVisible()
    })

    test('kiểm tra form: báo lỗi từng trường và yêu cầu đồng ý chính sách', async ({ page }) => {
        await page.goto(PDP)
        await page.locator('.buy .btn--primary').click()
        await page.goto('/thanh-toan')
        await page.locator('.summary button[form=coForm]').click()
        await expect(page.locator('.is-invalid')).toHaveCount(5)
    })

    test('gửi giỏ hàng để nhận báo giá', async ({ page }) => {
        await page.goto(PDP)
        await page.locator('.buy .btn--primary').click()
        await page.goto('/gio-hang')
        await page.getByRole('button', { name: 'Gửi giỏ hàng để nhận báo giá' }).click()
        const modal = page.getByRole('dialog')
        await expect(modal.locator('input[name=products]')).toHaveValue(/Gạch Terrazzo Venezia/)
        await modal.locator('input[name=name]').fill('KTS E2E')
        await modal.locator('input[name=phone]').fill('0905000333')
        await modal.getByRole('button', { name: /Gửi yêu cầu báo giá/ }).click()
        await expect(page.locator('.toast')).toContainText('Đã gửi')
    })

    test('bộ lọc nằm trong URL và giữ nguyên sau khi xem sản phẩm rồi quay lại', async ({
        page,
    }) => {
        await page.goto('/san-pham?cat=gach-op-lat')
        if (isMobile(page)) await page.locator('.filter-toggle').click()
        await page.locator('.color-dot[aria-label="Be / Kem"]').click()
        await expect(page).toHaveURL(/mau=be/)
        if (isMobile(page)) await page.locator('.filters__foot .btn--primary').click()
        await page.locator('.p-card__name a').first().click()
        await page.waitForURL(/san-pham\/.+/)
        await page.goBack()
        await expect(page).toHaveURL(/cat=gach-op-lat.*mau=be|mau=be.*cat=gach-op-lat/)
        await expect(page.locator('.af')).toContainText('Be / Kem')
    })

    test('tra cứu đơn bằng mã + SĐT', async ({ page }) => {
        await page.goto('/tai-khoan')
        await page.fill('input[name=code]', 'GH0000000000')
        await page.fill('input[name=phone]', '0905000999')
        await page.getByRole('button', { name: /Tra cứu/ }).click()
        await expect(page.getByRole('alert')).toContainText('Không tìm thấy')
    })

    test('xem 3D phối cảnh lát sàn (tải lười)', async ({ page }) => {
        await page.goto(PDP)
        await expect(page.locator('.v3d canvas')).toHaveCount(0)
        await page.locator('.gallery__3d').click()
        await expect(page.locator('.v3d canvas')).toBeVisible()
        await page.getByRole('radio', { name: 'Trong phòng' }).click()
        await expect(page.getByRole('radio', { name: 'Tường' })).toBeVisible()
    })
})
