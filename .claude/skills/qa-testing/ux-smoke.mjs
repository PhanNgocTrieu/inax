/**
 * GreenHabitat UI test with real Chrome (Playwright) – desktop 1440×900 & mobile 390×844.
 * Usage: node .claude/skills/qa-testing/ux-smoke.mjs <screenshot-dir> [baseUrl=http://localhost:3123]
 * Note: the checkout step CREATES A REAL ORDER in the dev DB – back up greenhabitat.db first (see SKILL.md).
 */
import { createRequire } from 'module'
const require = createRequire(new URL('../../../web/package.json', import.meta.url))
const { chromium } = require('@playwright/test')
const OUT = process.argv[2]
const B = process.argv[3] || 'http://localhost:3123'
const log = (...a) => console.log(...a)

const browser = await chromium.launch({ channel: 'chrome', headless: true })
async function run(name, viewport, isMobile) {
    const ctx = await browser.newContext({
        viewport,
        isMobile,
        hasTouch: isMobile,
        locale: 'vi-VN',
    })
    const page = await ctx.newPage()
    const errors = []
    page.on('console', (m) => {
        if (m.type() === 'error')
            errors.push(`${m.text().slice(0, 160)} @ ${page.url().replace(B, '')}`)
    })
    page.on('pageerror', (e) =>
        errors.push(`PAGEERROR ${e.message.slice(0, 160)} @ ${page.url().replace(B, '')}`),
    )
    page.on('response', (r) => {
        if (r.status() >= 400 && !r.url().includes('/khong-ton-tai'))
            errors.push(`HTTP ${r.status()} ${r.url().replace(B, '')}`)
    })
    const shot = (n, full = false) =>
        page.screenshot({ path: `${OUT}/${name}-${n}.png`, fullPage: full })

    const t0 = Date.now()
    await page.goto(B + '/', { waitUntil: 'networkidle' })
    log(name, 'home load ms', Date.now() - t0)
    await shot('01-home')
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight / 3))
    await page.waitForTimeout(800)
    await shot('02-home-scroll')
    // reveal check: elements still hidden after scrolling to bottom?
    await page.evaluate(async () => {
        for (let y = 0; y < document.body.scrollHeight; y += 400) {
            window.scrollTo(0, y)
            await new Promise((r) => setTimeout(r, 60))
        }
    })
    await page.waitForTimeout(800)
    log(
        name,
        'reveal not shown after full scroll:',
        await page.evaluate(() => document.querySelectorAll('.reveal:not(.is-in)').length),
    )
    await page.screenshot({ path: `${OUT}/${name}-03-home-full.png`, fullPage: true })

    if (!isMobile) {
        await page.evaluate(() => window.scrollTo(0, 0))
        await page.hover('.nav__item.has-mega > a')
        await page.waitForTimeout(500)
        await shot('04-mega')
        await page.mouse.move(5, 600)
    } else {
        await page.evaluate(() => window.scrollTo(0, 0))
        await page.click('button[aria-label="Mở menu"]')
        await page.waitForTimeout(500)
        await shot('04-mobile-nav')
        await page.click('.drawer--left button[aria-label="Đóng"]')
        await page.waitForTimeout(400)
    }

    // search
    await page.click('button[aria-label="Tìm kiếm"]')
    await page.waitForTimeout(400)
    await page.keyboard.type('gạch', { delay: 40 })
    await page.waitForTimeout(1200)
    await shot('05-search')
    log(name, 'search hits "gạch":', await page.locator('.sr-item').count())
    await page.fill('.search-box input', 'gach')
    await page.waitForTimeout(1200)
    log(name, 'search hits "gach" (no diacritics):', await page.locator('.sr-item').count())
    await page.fill('.search-box input', 'Lavabo')
    await page.waitForTimeout(1200)
    log(name, 'search hits "Lavabo":', await page.locator('.sr-item').count())
    await page.keyboard.press('Escape')
    await page.waitForTimeout(300)
    log(
        name,
        'search overlay still open after Esc (want 0):',
        await page.locator('.search-overlay').count(),
    )
    if (await page.locator('.search-overlay').count())
        await page.click('.search-overlay button[aria-label^="Đóng"]')

    // catalog
    await page.goto(B + '/san-pham', { waitUntil: 'networkidle' })
    await shot('06-catalog')
    log(name, 'catalog cards:', await page.locator('.p-card').count())
    if (isMobile) {
        await page.click('.filter-toggle')
        await page.waitForTimeout(400)
        await shot('07-filters-mobile')
        await page.click('.filters button[aria-label="Đóng"]')
    }
    await page.locator('.color-dot').first().click({ force: true })
    await page.waitForTimeout(300)
    await page.waitForTimeout(500)
    log(
        name,
        'after color filter cards:',
        await page.locator('.p-card').count(),
        'url (want ?mau=):',
        page.url().replace(B, ''),
    )
    await page.locator('.p-card__name a').first().click()
    await page.waitForURL(/san-pham\/.+/)
    await page.goBack()
    await page.waitForTimeout(800)
    log(
        name,
        'lọc → mở SP → Back, url (want ?mau=):',
        page.url().replace(B, ''),
        'cards:',
        await page.locator('.p-card').count(),
    )

    // PDP
    await page.goto(B + '/san-pham/gach-terrazzo-venezia-60x60', { waitUntil: 'networkidle' })
    await shot('08-pdp')
    await page.fill('.calc input[type=number]', '25')
    await page.waitForTimeout(200)
    log(
        name,
        'calc out:',
        (await page.locator('.calc__out').innerText()).replace(/\n/g, ' | '),
        ' qty=',
        await page.locator('.buy .qty input').inputValue(),
    )
    await page.locator('.calc').scrollIntoViewIfNeeded()
    await shot('09-pdp-calc')
    await page.click('.buy .btn--primary')
    await page.waitForTimeout(600)
    await shot('10-cart-drawer')
    log(name, 'cart count badge:', await page.locator('.cart-count').innerText())
    await page.keyboard.press('Escape')
    await page.waitForTimeout(300)
    await page.click('text=Đặt mẫu miễn phí')
    await page.waitForTimeout(400)
    await shot('11-sample-modal')
    await page.keyboard.press('Escape')
    await page.waitForTimeout(300)

    // cart + checkout
    await page.goto(B + '/gio-hang', { waitUntil: 'networkidle' })
    const qi = page.locator('.cart-table .qty input').first()
    await qi.fill('30')
    await qi.press('Enter')
    await page.waitForTimeout(400)
    log(
        name,
        'cart qty typed 30 m² ->',
        await page.locator('.cart-table .qty input').first().inputValue(),
        '(want 30,24 = 21 hộp)',
    )
    await shot('12-cart', true)
    await page.goto(B + '/thanh-toan', { waitUntil: 'networkidle' })
    await page.waitForTimeout(800)
    await shot('13-checkout', true)
    log(name, 'sticky checkout bar visible:', await page.locator('.co-sticky').isVisible())
    await page.click('#coForm button[type=submit], .summary button[form=coForm]')
    await page.waitForTimeout(500)
    await shot('14-checkout-errors')
    log(name, 'invalid fields shown:', await page.locator('.is-invalid').count())
    await page.fill('input[name=name]', 'Khách UX')
    await page.fill('input[name=phone]', '0905123456')
    await page.selectOption('select[name=province]', { index: 1 })
    await page.fill('input[name=ward]', 'Hòa Xuân')
    await page.fill('input[name=address]', '1 Test')
    await page.click('label.rc:has-text("COD")').catch(() => {})
    await page.click('.summary button[form=coForm]')
    await page.waitForTimeout(400)
    log(name, 'agree error:', await page.locator('.summary p[style*="danger"]').allInnerTexts())
    await page.check('input[name=agree]')
    await Promise.all([
        page.waitForURL(/dat-hang|mo-phong/, { timeout: 30000 }).catch(() => {}),
        page.click('.summary button[form=coForm]'),
    ])
    await page.waitForLoadState('networkidle')
    await shot('15-order-done', true)
    log(name, 'after order url:', page.url().replace(/t=\w+/, 't=***'))

    // misc pages
    await page.goto(B + '/san-pham', { waitUntil: 'networkidle' })
    await page.locator('.p-card__fav').first().click()
    await page.waitForTimeout(300)
    await page.goto(B + '/yeu-thich', { waitUntil: 'networkidle' })
    await page.waitForTimeout(800)
    log(name, 'favorites page cards:', await page.locator('.p-card').count())
    await shot('16-favorites')
    await page.goto(B + '/du-an', { waitUntil: 'networkidle' })
    await page.locator('a.proj').first().click()
    await page.waitForURL(/du-an\/.+/)
    await page.waitForLoadState('networkidle')
    log(
        name,
        'project detail:',
        page.url().replace(B, ''),
        'products:',
        await page.locator('.p-card').count(),
    )
    await shot('17-project', true)
    for (const p of ['/du-an', '/gioi-thieu', '/lien-he', '/tai-khoan', '/chinh-sach']) {
        await page.goto(B + p, { waitUntil: 'networkidle' })
        await shot('20' + p.replace(/\//g, '_'), true)
    }
    log(name, 'console errors:', JSON.stringify([...new Set(errors)].slice(0, 10)))
    await ctx.close()
}
await run('desk', { width: 1440, height: 900 }, false)
await run('mob', { width: 390, height: 844 }, true)
await browser.close()
