import { recordPayment } from '@/features/payments/ledger'
import { safeEqual } from '@/features/payments/gateways/sig'
import { payloadClient } from '@/lib/payload'
import { json } from '@/lib/http'

/**
 * Bank balance-change webhook (SePay format – https://docs.sepay.vn/tich-hop-webhooks.html).
 * The customer transfers with a description containing the order code (GHyymmddxxxx) → the order updates itself.
 * Partial transfers accumulate; the order stays pending until the amount due is reached.
 */
export async function POST(req: Request) {
    const key = process.env.SEPAY_API_KEY
    const auth = req.headers.get('authorization') || ''
    if (
        !key ||
        !safeEqual(Buffer.from(auth).toString('hex'), Buffer.from(`Apikey ${key}`).toString('hex'))
    )
        return json({ success: false }, 401)
    const b = await req.json().catch(() => ({}))
    if (b.transferType !== 'in') return json({ success: true })
    const code = String(b.content || b.description || '')
        .toUpperCase()
        .replace(/\s/g, '')
        .match(/GH\d{10}/)?.[0]
    if (!code) return json({ success: true, note: 'no order code' })
    const amount = Number(b.transferAmount)
    if (!(amount > 0)) return json({ success: true, note: 'no amount' })
    const r = await recordPayment(await payloadClient(), code, {
        provider: 'bank',
        amount,
        success: true,
        transactionId: String(b.id ?? b.referenceCode),
        raw: b,
    })
    return json({ success: true, status: r.status })
}
