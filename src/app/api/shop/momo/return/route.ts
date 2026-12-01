import { recordPayment } from '@/features/payments/ledger'
import { siteUrl } from '@/lib/http'
import { momoVerify } from '@/features/payments/gateways/momo'
import { payloadClient } from '@/lib/payload'
import { orderUrl } from '@/features/orders/service'

export async function GET(req: Request) {
    const q = Object.fromEntries(new URL(req.url).searchParams)
    const v = momoVerify(q)
    const base = siteUrl(req)
    if (!v.valid) return Response.redirect(`${base}/dat-hang/loi?reason=signature`)
    const payload = await payloadClient()
    const { docs } = await payload.find({
        collection: 'orders',
        where: { code: { equals: v.code } },
        limit: 1,
        overrideAccess: true,
        depth: 0,
    })
    const o = docs[0]
    if (!o) return Response.redirect(`${base}/dat-hang/loi`)
    await recordPayment(payload, v.code, {
        provider: 'momo',
        amount: v.amount,
        success: v.success,
        transactionId: v.transactionId,
        raw: q,
        expectedAmount: o.amountDue || o.total,
    })
    return Response.redirect(orderUrl(base, o.code, o.accessToken))
}
