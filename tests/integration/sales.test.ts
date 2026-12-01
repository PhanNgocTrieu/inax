// @vitest-environment node
/**
 * Integration test of the sales flow on a temporary SQLite DB (never touches the dev DB).
 */
import fs from 'fs'
import os from 'os'
import path from 'path'
import type { Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

const dbFile = path.join(os.tmpdir(), `gh-test-${process.pid}-${Date.now()}.db`)
process.env.DATABASE_URL = `file:${dbFile}`
process.env.PAYLOAD_SECRET ||= 'test-secret'

let payload: Payload
let shop: typeof import('@/features/checkout/priceCart') &
    typeof import('@/features/orders/service') &
    typeof import('@/features/payments/ledger')
let productId: number

beforeAll(async () => {
    const { getPayload } = await import('payload')
    const config = (await import('@/payload.config')).default
    payload = await getPayload({ config })
    shop = {
        ...(await import('@/features/checkout/priceCart')),
        ...(await import('@/features/orders/service')),
        ...(await import('@/features/payments/ledger')),
    }
    const cat = await payload.create({
        collection: 'categories',
        data: { name: 'Gạch thử', slug: 'gach-thu' },
        overrideAccess: true,
    })
    const p = await payload.create({
        collection: 'products',
        overrideAccess: true,
        data: {
            name: 'Gạch Thử Nghiệm',
            slug: 'gach-thu-nghiem',
            category: cat.id,
            price: 500_000,
            unit: 'm²',
            boxM2: 1.44,
            stock: 100,
            sizes: ['60×60 cm'],
            finishes: ['Mờ'],
            published: true,
        },
    })
    productId = p.id
    await payload.create({
        collection: 'coupons',
        data: { code: 'TEST10', type: 'percent', value: 10, usageLimit: 1, active: true },
        overrideAccess: true,
    })
}, 120_000)

afterAll(async () => {
    await payload?.destroy?.()
    for (const f of [dbFile, `${dbFile}-wal`, `${dbFile}-shm`]) fs.rmSync(f, { force: true })
})

const stockOf = async () =>
    (await payload.findByID({ collection: 'products', id: productId, depth: 0 })).stock
const newOrder = async (pay: 'bank' | 'deposit' | 'cod' = 'bank', coupon?: string) => {
    const r = await shop.priceCart(payload, [{ id: productId, qty: 10 }], {
        ship: 'pickup',
        pay,
        coupon,
    })
    return shop.createOrder(payload, {
        paymentMethod: pay,
        shippingMethod: 'pickup',
        customerName: 'Khách Test',
        customerPhone: '0905000001',
        items: r.items.map(({ boxes: _b, inStock: _s, sku: _k, ...i }) => i),
        subtotal: r.subtotal,
        discount: r.discount,
        couponCode: r.couponCode,
        shippingFee: r.shippingFee,
        total: r.total,
        amountDue: r.amountDue,
    })
}

describe('priceCart', () => {
    it('giá lấy từ DB, số lượng làm tròn theo hộp', async () => {
        const r = await shop.priceCart(payload, [{ id: productId, qty: 10 }], { ship: 'pickup' })
        expect(r.items[0].qty).toBe(10.08) // 10 ÷ 1.44 = 6.94 ⇒ 7 boxes
        expect(r.subtotal).toBe(5_040_000)
        expect(r.errors).toEqual([])
    })
})

describe('recordPayment', () => {
    it('idempotent kể cả khi gọi đồng thời', async () => {
        const o = await newOrder()
        const calls = Array.from({ length: 5 }, () =>
            shop.recordPayment(payload, o.code, {
                provider: 'bank',
                amount: o.total,
                success: true,
                transactionId: 'TX-1',
            }),
        )
        const results = await Promise.all(calls)
        expect(results.filter((r) => r.status === 'ok')).toHaveLength(1)
        const after = await payload.findByID({ collection: 'orders', id: o.id, depth: 0 })
        expect(after.paidAmount).toBe(o.total)
        expect(after.status).toBe('paid')
    })

    it('từ chối số tiền không khớp khi có expectedAmount', async () => {
        const o = await newOrder()
        const r = await shop.recordPayment(payload, o.code, {
            provider: 'vnpay',
            amount: 1000,
            success: true,
            transactionId: 'TX-2',
            expectedAmount: o.total,
        })
        expect(r.status).toBe('amount_mismatch')
        expect((await payload.findByID({ collection: 'orders', id: o.id, depth: 0 })).status).toBe(
            'pending_payment',
        )
    })

    it('cọc rồi trả nốt', async () => {
        const o = await newOrder('deposit')
        await shop.recordPayment(payload, o.code, {
            provider: 'bank',
            amount: o.amountDue!,
            success: true,
            transactionId: 'TX-3a',
        })
        expect((await payload.findByID({ collection: 'orders', id: o.id, depth: 0 })).status).toBe(
            'deposit_paid',
        )
        await shop.recordPayment(payload, o.code, {
            provider: 'bank',
            amount: o.total - o.amountDue!,
            success: true,
            transactionId: 'TX-3b',
        })
        expect((await payload.findByID({ collection: 'orders', id: o.id, depth: 0 })).status).toBe(
            'paid',
        )
    })
})

describe('Kho & mã giảm giá theo trạng thái đơn', () => {
    it('chỉ trừ kho khi đơn được thanh toán, trả lại khi hủy', async () => {
        const s0 = await stockOf()
        const o = await newOrder('bank', 'TEST10')
        expect(o.discount).toBeGreaterThan(0)
        expect(await stockOf()).toBe(s0)
        await shop.recordPayment(payload, o.code, {
            provider: 'bank',
            amount: o.total,
            success: true,
            transactionId: 'TX-4',
        })
        expect(await stockOf()).toBeCloseTo(s0! - 10.08)
        const c1 = (
            await payload.find({ collection: 'coupons', where: { code: { equals: 'TEST10' } } })
        ).docs[0]
        expect(c1.usedCount).toBe(1)
        // Coupon allows only 1 use ⇒ the next order is rejected
        const r = await shop.priceCart(payload, [{ id: productId, qty: 1 }], { coupon: 'TEST10' })
        expect(r.couponError).toMatch(/hết lượt/)

        await payload.update({
            collection: 'orders',
            id: o.id,
            data: { status: 'cancelled' },
            overrideAccess: true,
        })
        expect(await stockOf()).toBeCloseTo(s0!)
        const c2 = (
            await payload.find({ collection: 'coupons', where: { code: { equals: 'TEST10' } } })
        ).docs[0]
        expect(c2.usedCount).toBe(0)
    })

    it('COD giữ kho ngay khi đặt', async () => {
        const s0 = await stockOf()
        const o = await newOrder('cod')
        expect(o.status).toBe('pending_confirm')
        expect(await stockOf()).toBeCloseTo(s0! - 10.08)
    })

    it('chặn chuyển trạng thái sai quy trình', async () => {
        const o = await newOrder()
        await expect(
            payload.update({
                collection: 'orders',
                id: o.id,
                data: { status: 'completed' },
                overrideAccess: true,
            }),
        ).rejects.toThrow(/Không thể chuyển/)
    })
})

describe('Khách hàng & hết hạn đơn', () => {
    it('gộp khách theo SĐT', async () => {
        const { docs } = await payload.find({
            collection: 'customers',
            where: { phone: { equals: '0905000001' } },
        })
        expect(docs).toHaveLength(1)
        expect(docs[0].orderCount).toBeGreaterThanOrEqual(5)
    })
    it('hủy đơn chuyển khoản quá 48h chưa trả', async () => {
        const o = await newOrder()
        const r = await shop.expireStaleOrders(payload, Date.now() + 49 * 3600e3)
        expect(r.cancelled).toBeGreaterThanOrEqual(1)
        expect((await payload.findByID({ collection: 'orders', id: o.id, depth: 0 })).status).toBe(
            'cancelled',
        )
    })
})
