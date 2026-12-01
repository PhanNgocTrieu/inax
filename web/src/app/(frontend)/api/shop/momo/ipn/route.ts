import { recordPayment } from '@/lib/shop'
import { momoVerify } from '@/lib/payments/momo'
import { getP } from '../../_util'

export async function POST(req: Request) {
    const body = await req.json().catch(() => ({}))
    const v = momoVerify(body)
    if (!v.valid) return new Response('invalid signature', { status: 400 })
    const payload = await getP()
    const { docs } = await payload.find({
        collection: 'orders',
        where: { code: { equals: v.code } },
        limit: 1,
        overrideAccess: true,
        depth: 0,
    })
    const o = docs[0]
    if (!o) return new Response(null, { status: 204 })
    const r = await recordPayment(payload, v.code, {
        provider: 'momo',
        amount: v.amount,
        success: v.success,
        transactionId: v.transactionId,
        raw: body,
        expectedAmount: o.amountDue || o.total,
    })
    if (r.status === 'amount_mismatch') payload.logger.warn(`[momo] ${v.code}: số tiền không khớp`)
    return new Response(null, { status: 204 })
}
