import { getPayload } from 'payload'
import config from '@payload-config'
import { limited } from '../api/shop/_util'

export async function GET(req: Request) {
    const u = new URL(req.url)
    if (limited(req, 'lookup')) return Response.redirect(new URL('/tai-khoan?err=2', u.origin))
    const code = (u.searchParams.get('code') || '').trim().toUpperCase()
    const phone = (u.searchParams.get('phone') || '').replace(/[\s.]/g, '')
    if (!/^GH\d{10}$/.test(code) || !/^0\d{9}$/.test(phone))
        return Response.redirect(new URL('/tai-khoan?err=1', u.origin))
    const payload = await getPayload({ config })
    const { docs } = await payload.find({
        collection: 'orders',
        where: { code: { equals: code }, customerPhone: { equals: phone } },
        limit: 1,
        overrideAccess: true,
        depth: 0,
    })
    const o = docs[0]
    return Response.redirect(
        new URL(o ? `/dat-hang/${o.code}?t=${o.accessToken}` : '/tai-khoan?err=1', u.origin),
    )
}
