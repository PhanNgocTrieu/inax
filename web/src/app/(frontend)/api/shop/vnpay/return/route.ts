import { recordPayment, siteUrl } from '@/lib/shop'
import { vnpayVerify } from '@/lib/payments/vnpay'
import { getP, orderUrl } from '../../_util'

/**
 * Browser returning from VNPAY. The IPN is the primary confirmation; here we only record the payment
 * when the signature is valid AND the amount matches (idempotent with the IPN thanks to the payment ledger).
 */
export async function GET(req: Request) {
    const v = vnpayVerify(new URL(req.url).searchParams)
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
        provider: 'vnpay',
        amount: v.amount,
        success: v.success,
        transactionId: v.transactionId,
        raw: v.raw,
        expectedAmount: o.amountDue || o.total,
    })
    return Response.redirect(orderUrl(base, o.code, o.accessToken))
}
