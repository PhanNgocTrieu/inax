import crypto from 'crypto'
import type { Payload } from 'payload'
import type { Order, Product, Setting } from '@/payload-types'
import {
    couponDiscount,
    depositAmount,
    fmtVnd,
    normalizeQty,
    pendingTtlMinutes,
    shippingFee,
    statusAfterPayment,
    type OrderStatus,
    type PayMethod,
    type ShipMethod,
} from './pricing'

import { vnpayEnabled } from './payments/vnpay'
import { momoEnabled } from './payments/momo'
import { zalopayEnabled } from './payments/zalopay'
export { ONLINE_GATEWAYS, shippingFee, type PayMethod, type ShipMethod } from './pricing'

/** The mock gateway is enabled only in dev, or in a demo with PAYMENT_MOCK=1 */
export const mockAllowed = () =>
    process.env.PAYMENT_MOCK === '1' || process.env.NODE_ENV !== 'production'
/** Whether a method is usable right now (online gateways need API keys, or the mock gateway) */
export function payMethodAvailable(pay: string) {
    if (pay === 'vnpay' || pay === 'card') return vnpayEnabled() || mockAllowed()
    if (pay === 'momo') return momoEnabled() || mockAllowed()
    if (pay === 'zalopay') return zalopayEnabled() || mockAllowed()
    return true
}
export type CartLine = { id: number | string; size?: string; finish?: string; qty: number }

export async function getSettings(payload: Payload): Promise<Setting> {
    return payload.findGlobal({ slug: 'settings', depth: 0 })
}

/** Recalculate the whole order on the server – never trust prices from the browser */
export async function priceCart(
    payload: Payload,
    lines: CartLine[],
    opts: { ship?: ShipMethod; coupon?: string; pay?: PayMethod } = {},
) {
    const settings = await getSettings(payload)
    const ids = [...new Set(lines.map((l) => Number(l.id)).filter(Number.isFinite))]
    const { docs } = ids.length
        ? await payload.find({
              collection: 'products',
              where: { id: { in: ids }, published: { equals: true } },
              limit: ids.length,
              depth: 0,
              overrideAccess: true,
          })
        : { docs: [] as Product[] }
    const byId = new Map(docs.map((p) => [p.id, p as Product]))
    const errors: string[] = []
    const items = lines.flatMap((l) => {
        const p = byId.get(Number(l.id))
        if (!p) {
            errors.push('Một sản phẩm trong giỏ không còn được bán.')
            return []
        }
        const qty = normalizeQty(l.qty, p)
        if (!qty || qty > 100000) {
            errors.push(`Số lượng không hợp lệ: ${p.name}`)
            return []
        }
        const size = p.sizes?.includes(l.size || '') ? l.size : p.sizes?.[0] || undefined
        const finish = p.finishes?.includes(l.finish || '')
            ? l.finish
            : p.finishes?.[0] || undefined
        return [
            {
                product: p.id,
                name: p.name,
                sku: p.sku || undefined,
                size,
                finish,
                unit: p.unit,
                unitPrice: p.price,
                qty,
                lineTotal: Math.round(p.price * qty),
                boxes: p.boxM2 && p.unit === 'm²' ? Math.round(qty / p.boxM2) : undefined,
                inStock: (p.stock ?? 0) >= qty,
            },
        ]
    })
    const subtotal = items.reduce((s, i) => s + i.lineTotal, 0)

    let discount = 0,
        couponCode: string | undefined,
        couponError: string | undefined
    if (opts.coupon) {
        const code = opts.coupon.trim().toUpperCase()
        const { docs: cs } = await payload.find({
            collection: 'coupons',
            where: { code: { equals: code } },
            limit: 1,
            depth: 0,
            overrideAccess: true,
        })
        const r = couponDiscount(cs[0] as never, subtotal)
        if (r.error) couponError = r.error
        else {
            discount = r.discount
            couponCode = cs[0].code
        }
    }

    const ship = opts.ship || 'dn'
    const fee = shippingFee(settings, ship, subtotal)
    const total = subtotal - discount + fee
    const amountDue = opts.pay === 'deposit' ? depositAmount(total, settings.depositPercent) : total
    if (opts.pay === 'cod' && total > (settings.codLimit ?? 20000000))
        errors.push(`COD chỉ áp dụng cho đơn dưới ${fmtVnd(settings.codLimit ?? 20000000)}`)
    if (
        opts.pay &&
        (!(settings.enabledPayments || []).includes(opts.pay) || !payMethodAvailable(opts.pay))
    )
        errors.push('Phương thức thanh toán chưa được hỗ trợ, vui lòng chọn phương thức khác')

    return {
        settings,
        items,
        subtotal,
        discount,
        couponCode,
        couponError,
        shippingFee: fee,
        total,
        amountDue,
        errors,
    }
}

export const fmt = fmtVnd

export async function newOrderCode(payload: Payload) {
    const d = new Date(Date.now() + 7 * 3600e3) // Vietnam time
    const day = d.toISOString().slice(2, 10).replace(/-/g, '')
    for (let i = 0; i < 10; i++) {
        const code = `GH${day}${crypto.randomInt(1000, 10000)}`
        const { totalDocs } = await payload.count({
            collection: 'orders',
            where: { code: { equals: code } },
            overrideAccess: true,
        })
        if (!totalDocs) return code
    }
    throw new Error('Không tạo được mã đơn')
}

type NewOrder = Omit<
    Order,
    'id' | 'code' | 'accessToken' | 'createdAt' | 'updatedAt' | 'status' | 'paidAmount' | 'sizes'
> & { status?: OrderStatus }
/** Create an order (shared by website checkout and B2B quotes) – links the customer by phone number */
export async function createOrder(payload: Payload, data: NewOrder) {
    const code = await newOrderCode(payload)
    const accessToken = crypto.randomBytes(16).toString('hex')
    const customer = await upsertCustomer(payload, {
        name: data.customerName,
        phone: data.customerPhone,
        email: data.customerEmail,
        company: data.vat?.company,
        taxCode: data.vat?.taxCode,
    })
    const status: OrderStatus =
        data.status || (data.paymentMethod === 'cod' ? 'pending_confirm' : 'pending_payment')
    const order = await payload.create({
        collection: 'orders',
        overrideAccess: true,
        data: {
            ...data,
            code,
            accessToken,
            status,
            paidAmount: 0,
            customer: customer?.id,
            statusHistory: [{ from: '', to: status, by: 'website', at: new Date().toISOString() }],
        },
    })
    if (customer) {
        await payload.update({
            collection: 'customers',
            id: customer.id,
            overrideAccess: true,
            data: {
                orderCount: (customer.orderCount || 0) + 1,
                totalSpent: (customer.totalSpent || 0) + order.total,
            },
        })
    }
    return order
}

/** Find or create a customer by phone number (fills in missing info, never overwrites) */
export async function upsertCustomer(
    payload: Payload,
    c: {
        name?: string | null
        phone?: string | null
        email?: string | null
        type?: string
        company?: string | null
        taxCode?: string | null
    },
) {
    const phone = (c.phone || '').replace(/\s/g, '')
    if (!/^0\d{9}$/.test(phone)) return null
    const { docs } = await payload.find({
        collection: 'customers',
        where: { phone: { equals: phone } },
        limit: 1,
        depth: 0,
        overrideAccess: true,
    })
    const typeMap: Record<string, string> = {
        'Nhà thầu': 'contractor',
        'Kiến trúc sư / Thiết kế': 'architect',
        'Chủ đầu tư dự án': 'contractor',
    }
    const type = (c.type && typeMap[c.type]) || undefined
    if (docs[0]) {
        const ex = docs[0]
        const patch: Record<string, unknown> = {}
        if (!ex.email && c.email) patch.email = c.email
        if (!ex.company && c.company) patch.company = c.company
        if (!ex.taxCode && c.taxCode) patch.taxCode = c.taxCode
        if (type && ex.type === 'retail') patch.type = type
        return Object.keys(patch).length
            ? payload.update({
                  collection: 'customers',
                  id: ex.id,
                  data: patch,
                  overrideAccess: true,
              })
            : ex
    }
    return payload.create({
        collection: 'customers',
        overrideAccess: true,
        data: {
            name: c.name || phone,
            phone,
            email: c.email || undefined,
            company: c.company || undefined,
            taxCode: c.taxCode || undefined,
            type: (type || 'retail') as never,
        },
    })
}

/** Duplicate dedupeKey error: Payload returns a per-field ValidationError, or a raw UNIQUE error from the DB on concurrent writes */
const isUniqueViolation = (e: unknown) => {
    const err = e as {
        message?: string
        data?: { errors?: { path?: string }[] }
        cause?: { message?: string }
    }
    if (err?.data?.errors?.some((x) => x.path === 'dedupeKey')) return true
    return /unique|duplicate|already exists/i.test(
        `${err?.message || ''} ${err?.cause?.message || ''}`,
    )
}

export type PaymentResult = {
    order?: Order
    status: 'ok' | 'not_found' | 'duplicate' | 'amount_mismatch'
}

/**
 * Record a payment result – idempotent and safe under concurrent calls:
 * 1. Write the transaction to the `payments` ledger (dedupeKey UNIQUE) – duplicate calls are rejected by the DB.
 * 2. Recompute `paidAmount` = sum of successful transactions (no read–modify–write accumulation).
 * 3. Update the status via the state machine (the Orders hook deducts stock / counts the coupon use).
 * `expectedAmount`: if given, a successful transaction with a different amount is NOT recorded.
 */
export async function recordPayment(
    payload: Payload,
    code: string,
    p: {
        provider: string
        amount: number
        success: boolean
        transactionId?: string
        raw?: unknown
        expectedAmount?: number
    },
): Promise<PaymentResult> {
    const { docs } = await payload.find({
        collection: 'orders',
        where: { code: { equals: code } },
        limit: 1,
        overrideAccess: true,
        depth: 0,
    })
    const order = docs[0]
    if (!order) return { status: 'not_found' }
    if (
        p.success &&
        p.expectedAmount !== undefined &&
        Math.round(p.amount) !== Math.round(p.expectedAmount)
    ) {
        payload.logger.warn(
            `[payment] ${code} ${p.provider}: số tiền ${p.amount} khác kỳ vọng ${p.expectedAmount}`,
        )
        return { order, status: 'amount_mismatch' }
    }
    const transactionId = p.transactionId || `${p.provider}-${Date.now()}-${crypto.randomInt(1e6)}`
    try {
        await payload.create({
            collection: 'payments',
            overrideAccess: true,
            data: {
                order: order.id,
                orderCode: order.code,
                provider: p.provider,
                amount: Math.round(p.amount),
                status: p.success ? 'success' : 'failed',
                transactionId,
                dedupeKey: `${p.provider}:${transactionId}`,
                raw: (p.raw ?? null) as never,
            },
        })
    } catch (e) {
        if (isUniqueViolation(e)) return { order, status: 'duplicate' }
        throw e
    }
    return { order: await syncOrderPayments(payload, order.id, p.success), status: 'ok' }
}

/** Recompute the amount paid + order status from the payment ledger */
export async function syncOrderPayments(payload: Payload, orderId: number, lastSuccess = true) {
    const order = await payload.findByID({
        collection: 'orders',
        id: orderId,
        depth: 0,
        overrideAccess: true,
    })
    const { docs: pays } = await payload.find({
        collection: 'payments',
        where: { order: { equals: orderId } },
        limit: 1000,
        depth: 0,
        overrideAccess: true,
        pagination: false,
    })
    const paidAmount = pays.reduce(
        (s, x) => s + (x.status === 'success' ? x.amount : x.status === 'refunded' ? -x.amount : 0),
        0,
    )
    const status = statusAfterPayment(order as never, paidAmount, lastSuccess)
    if (paidAmount === order.paidAmount && status === order.status) return order
    return payload.update({
        collection: 'orders',
        id: orderId,
        overrideAccess: true,
        context: { actor: 'cổng thanh toán' },
        data: { paidAmount, status },
    })
}

/** Cancel orders awaiting payment past their deadline (called periodically via /api/shop/cron) */
export async function expireStaleOrders(payload: Payload, now = Date.now()) {
    const { docs } = await payload.find({
        collection: 'orders',
        overrideAccess: true,
        depth: 0,
        limit: 200,
        pagination: false,
        where: {
            status: { in: ['pending_payment', 'failed'] },
            paidAmount: { equals: 0 },
            createdAt: { less_than: new Date(now - 60 * 60e3).toISOString() },
        },
    })
    let cancelled = 0
    for (const o of docs) {
        if (now - new Date(o.createdAt).getTime() < pendingTtlMinutes(o.paymentMethod) * 60e3)
            continue
        await payload.update({
            collection: 'orders',
            id: o.id,
            overrideAccess: true,
            context: { actor: 'tự động hết hạn' },
            data: {
                status: 'cancelled',
                internalNote: [o.internalNote, 'Tự hủy: quá hạn thanh toán']
                    .filter(Boolean)
                    .join('\n'),
            },
        })
        cancelled++
    }
    return { checked: docs.length, cancelled }
}

export function siteUrl(req?: Request) {
    if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL.replace(/\/$/, '')
    if (req) {
        const u = new URL(req.url)
        return u.origin
    }
    return 'http://localhost:3000'
}
export function clientIp(req: Request) {
    return (
        (req.headers.get('cf-connecting-ip') || req.headers.get('x-forwarded-for') || '')
            .split(',')[0]
            .trim() || '127.0.0.1'
    )
}
