import { recordPayment, siteUrl } from '@/lib/shop'
import { momoVerify } from '@/lib/payments/momo'
import { getP, orderUrl } from '../../_util'

export async function GET(req: Request) {
    const q = Object.fromEntries(new URL(req.url).searchParams)
    const v = momoVerify(q)
    const base = siteUrl(req)
    if (!v.valid) return Response.redirect(`${base}/dat-hang/loi?reason=signature`)
    const payload = await getP()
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
