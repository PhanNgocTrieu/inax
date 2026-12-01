import { priceCart } from '@/features/checkout/priceCart'
import { payloadClient } from '@/lib/payload'
import { json, limited } from '@/lib/http'

export async function POST(req: Request) {
    const tooFast = limited(req, 'price')
    if (tooFast) return tooFast
    const body = await req.json().catch(() => ({}))
    const payload = await payloadClient()
    const r = await priceCart(payload, Array.isArray(body.lines) ? body.lines.slice(0, 100) : [], {
        ship: body.ship,
        coupon: body.coupon,
        pay: body.pay,
    })
    return json({
        items: r.items,
        subtotal: r.subtotal,
        discount: r.discount,
        couponCode: r.couponCode,
        couponError: r.couponError,
        shippingFee: r.shippingFee,
        total: r.total,
        amountDue: r.amountDue,
        errors: r.errors,
    })
}
