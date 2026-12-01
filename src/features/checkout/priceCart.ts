import type { Payload } from 'payload'
import type { Product } from '@/payload-types'
import { fetchSettings } from '@/lib/settings'
import { fmtVnd } from '@/lib/format'
import { payMethodAvailable } from '@/features/payments/availability'
import type { PayMethod } from '@/features/payments/methods'
import {
    couponDiscount,
    depositAmount,
    normalizeQty,
    shippingFee,
    type ShipMethod,
} from './pricing'

export type CartLine = { id: number | string; size?: string; finish?: string; qty: number }

/** Recalculate the whole order on the server – never trust prices from the browser */
export async function priceCart(
    payload: Payload,
    lines: CartLine[],
    opts: { ship?: ShipMethod; coupon?: string; pay?: PayMethod } = {},
) {
    const settings = await fetchSettings(payload)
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
