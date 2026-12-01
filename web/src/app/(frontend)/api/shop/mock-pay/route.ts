import { recordPayment, siteUrl } from '@/lib/shop'
import { getP, json, mockAllowed, orderUrl } from '../_util'

/** Only used while payment gateway keys are not configured (dev / demo environment) */
export async function POST(req: Request) {
    if (!mockAllowed()) return json({ error: 'Not found' }, 404)
    const { code, t, success, provider } = await req.json().catch(() => ({}))
    const payload = await getP()
    const { docs } = await payload.find({
        collection: 'orders',
        where: { code: { equals: String(code || '') } },
        limit: 1,
        overrideAccess: true,
        depth: 0,
    })
    const o = docs[0]
    if (!o || !t || o.accessToken !== t) return json({ error: 'Không tìm thấy đơn' }, 404)
    const remaining = Math.max(0, (o.amountDue || o.total) - (o.paidAmount || 0))
    await recordPayment(payload, o.code, {
        provider: `mock-${String(provider || 'vnpay').slice(0, 20)}`,
        amount: remaining,
        success: Boolean(success),
        transactionId: `MOCK${Date.now()}`,
    })
    return json({ redirect: orderUrl(siteUrl(req), o.code, t) })
}
