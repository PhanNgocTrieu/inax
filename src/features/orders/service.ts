import crypto from 'crypto'
import type { Payload } from 'payload'
import type { Order } from '@/payload-types'
import { upsertCustomer } from '@/features/customers/service'
import { pendingTtlMinutes, type OrderStatus } from './status'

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

export const orderUrl = (base: string, code: string, token?: string | null) =>
    `${base}/dat-hang/${code}${token ? `?t=${token}` : ''}`
