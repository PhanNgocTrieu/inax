import { createOrder } from '@/features/orders/service'
import { siteUrl } from '@/lib/http'
import { depositAmount } from '@/features/checkout/pricing'
import { payloadClient } from '@/lib/payload'
import { json, limited, str } from '@/lib/http'
import { orderUrl } from '@/features/orders/service'

/** Customer accepts a quote ⇒ create an order at the quoted prices (deposit or full bank transfer) */
export async function POST(req: Request) {
    const tooFast = limited(req, 'quote')
    if (tooFast) return tooFast
    const b = await req.json().catch(() => ({}))
    const pay = b.pay === 'bank' ? 'bank' : 'deposit'
    const payload = await payloadClient()
    const { docs } = await payload.find({
        collection: 'quotes',
        where: { code: { equals: str(b.code, 20) } },
        limit: 1,
        depth: 0,
        overrideAccess: true,
    })
    const q = docs[0]
    if (!q || !b.t || q.accessToken !== b.t) return json({ error: 'Không tìm thấy báo giá' }, 404)
    if (q.status === 'converted' && q.order) {
        const o = await payload.findByID({
            collection: 'orders',
            id: typeof q.order === 'object' ? q.order.id : q.order,
            depth: 0,
            overrideAccess: true,
        })
        return json({ redirect: orderUrl(siteUrl(req), o.code, o.accessToken) })
    }
    if (q.status !== 'sent' && q.status !== 'accepted')
        return json({ error: 'Báo giá chưa được gửi hoặc đã hết hiệu lực' }, 422)
    if (q.validUntil && new Date(q.validUntil) < new Date())
        return json({ error: 'Báo giá đã hết hạn, vui lòng liên hệ để được cập nhật' }, 422)

    const total = q.total || 0
    const order = await createOrder(payload, {
        paymentMethod: pay,
        shippingMethod: 'dn',
        quote: q.id,
        customer: typeof q.customer === 'object' ? q.customer?.id : q.customer,
        customerName: q.customerName,
        customerPhone: q.customerPhone,
        customerEmail: q.customerEmail,
        address: str(b.address, 400) || undefined,
        note: [q.projectName && `Công trình: ${q.projectName}`, `Theo báo giá ${q.code}`]
            .filter(Boolean)
            .join(' · '),
        items: (q.items || []).map((i) => ({
            product: typeof i.product === 'object' ? i.product.id : i.product,
            name: i.name || '',
            size: i.size,
            finish: i.finish,
            unit: i.unit,
            unitPrice: i.unitPrice || 0,
            qty: i.qty,
            lineTotal: i.lineTotal || 0,
        })),
        subtotal: q.subtotal || 0,
        discount: 0,
        shippingFee: q.shippingFee || 0,
        total,
        amountDue: pay === 'deposit' ? depositAmount(total, q.depositPercent) : total,
    })
    await payload.update({
        collection: 'quotes',
        id: q.id,
        overrideAccess: true,
        data: { status: 'converted', order: order.id },
    })
    return json({ redirect: orderUrl(siteUrl(req), order.code, order.accessToken) })
}
