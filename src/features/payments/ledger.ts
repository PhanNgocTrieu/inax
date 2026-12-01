import crypto from 'crypto'
import type { Payload } from 'payload'
import type { Order } from '@/payload-types'
import { statusAfterPayment } from '@/features/orders/status'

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
