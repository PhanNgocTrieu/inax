import { recordPayment } from '@/features/payments/ledger'
import { vnpayVerify } from '@/features/payments/gateways/vnpay'
import { payloadClient } from '@/lib/payload'

/** IPN: VNPAY calls server-to-server – the authoritative payment confirmation */
export async function GET(req: Request) {
    const v = vnpayVerify(new URL(req.url).searchParams)
    if (!v.valid) return Response.json({ RspCode: '97', Message: 'Invalid signature' })
    const payload = await payloadClient()
    const { docs } = await payload.find({
        collection: 'orders',
        where: { code: { equals: v.code } },
        limit: 1,
        overrideAccess: true,
        depth: 0,
    })
    const o = docs[0]
    if (!o) return Response.json({ RspCode: '01', Message: 'Order not found' })
    const expected = o.amountDue || o.total
    if (v.amount !== expected) return Response.json({ RspCode: '04', Message: 'Invalid amount' })
    if (
        ['paid', 'deposit_paid', 'processing', 'shipping', 'completed'].includes(o.status) &&
        (o.paidAmount || 0) >= expected
    )
        return Response.json({ RspCode: '02', Message: 'Order already confirmed' })
    const r = await recordPayment(payload, v.code, {
        provider: 'vnpay',
        amount: v.amount,
        success: v.success,
        transactionId: v.transactionId,
        raw: v.raw,
        expectedAmount: expected,
    })
    if (r.status === 'duplicate')
        return Response.json({ RspCode: '02', Message: 'Order already confirmed' })
    return Response.json({ RspCode: '00', Message: 'Confirm Success' })
}
