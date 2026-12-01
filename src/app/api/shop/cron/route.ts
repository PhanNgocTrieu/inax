import { expireStaleOrders } from '@/features/orders/service'
import { safeEqual } from '@/features/payments/gateways/sig'
import { payloadClient } from '@/lib/payload'
import { json } from '@/lib/http'

/**
 * Periodic jobs – call every 15 minutes (hosting cron / Cloudflare / GitHub Actions):
 *   curl -H "Authorization: Bearer $CRON_SECRET" https://<domain>/api/shop/cron
 */
export async function GET(req: Request) {
    const secret = process.env.CRON_SECRET
    const auth = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '')
    if (
        !secret ||
        !safeEqual(Buffer.from(auth).toString('hex'), Buffer.from(secret).toString('hex'))
    )
        return json({ error: 'Unauthorized' }, 401)
    const payload = await payloadClient()
    const expired = await expireStaleOrders(payload)
    const { docs } = await payload.find({
        collection: 'quotes',
        where: {
            status: { in: ['draft', 'sent'] },
            validUntil: { less_than: new Date().toISOString() },
        },
        limit: 200,
        depth: 0,
        overrideAccess: true,
    })
    for (const q of docs)
        await payload.update({
            collection: 'quotes',
            id: q.id,
            data: { status: 'expired' },
            overrideAccess: true,
        })
    return json({ ok: true, expiredOrders: expired.cancelled, expiredQuotes: docs.length })
}
