import type { Payload, PayloadRequest } from 'payload'
import type { Order } from '@/payload-types'
import { isCommitted } from './pricing'

const idOf = (v: unknown) =>
    v && typeof v === 'object' ? (v as { id: number }).id : (v as number | undefined)

/**
 * Business side effects when an order's status changes (runs in the Orders afterChange hook):
 * - Order enters a "committed" status (paid/deposit/COD confirmed…) ⇒ deduct stock + count 1 coupon use.
 * - Order cancelled/failed after being committed ⇒ return stock + give back the coupon use.
 * The `stockCommitted` / `couponCounted` flags on the order make sure each runs exactly once.
 */
export async function applyOrderEffects(
    payload: Payload,
    doc: Order,
    req?: PayloadRequest,
): Promise<Order> {
    const commit = isCommitted(doc.status) && !doc.stockCommitted
    const release = (doc.status === 'cancelled' || doc.status === 'failed') && doc.stockCommitted
    if (!commit && !release) return doc
    const sign = commit ? -1 : 1

    for (const item of doc.items || []) {
        const productId = idOf(item.product)
        if (!productId) continue
        const p = await payload
            .findByID({
                collection: 'products',
                id: productId,
                depth: 0,
                overrideAccess: true,
                req,
            })
            .catch(() => null)
        if (!p) continue
        await payload.update({
            collection: 'products',
            id: productId,
            overrideAccess: true,
            req,
            context: { skipSearch: true },
            data: { stock: Math.round(((p.stock || 0) + sign * item.qty) * 100) / 100 },
        })
        await payload.create({
            collection: 'inventory-movements',
            overrideAccess: true,
            req,
            context: { fromOrder: true },
            data: {
                product: productId,
                qty: sign * item.qty,
                reason: commit ? 'sale' : 'release',
                orderCode: doc.code,
            },
        })
    }

    let couponCounted = doc.couponCounted
    if (doc.couponCode && (commit ? !doc.couponCounted : doc.couponCounted)) {
        const { docs } = await payload.find({
            collection: 'coupons',
            where: { code: { equals: doc.couponCode } },
            limit: 1,
            depth: 0,
            overrideAccess: true,
            req,
        })
        if (docs[0]) {
            await payload.update({
                collection: 'coupons',
                id: docs[0].id,
                overrideAccess: true,
                req,
                data: { usedCount: Math.max(0, (docs[0].usedCount || 0) + (commit ? 1 : -1)) },
            })
        }
        couponCounted = commit
    }

    return payload.update({
        collection: 'orders',
        id: doc.id,
        overrideAccess: true,
        req,
        context: { skipEffects: true },
        data: { stockCommitted: commit, couponCounted },
    })
}
