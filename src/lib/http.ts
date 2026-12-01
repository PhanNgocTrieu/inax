/** Helpers for route handlers (app/api/**) */
import { LIMITS, rateLimit, tooMany } from './rateLimit'

export function siteUrl(req?: Request) {
    if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL.replace(/\/$/, '')
    if (req) {
        const u = new URL(req.url)
        return u.origin
    }
    return 'http://localhost:3000'
}

export function clientIp(req: Request) {
    return (
        (req.headers.get('cf-connecting-ip') || req.headers.get('x-forwarded-for') || '')
            .split(',')[0]
            .trim() || '127.0.0.1'
    )
}

export const json = (data: unknown, status = 200) => Response.json(data, { status })

export const str = (v: unknown, max = 200) => (typeof v === 'string' ? v.trim().slice(0, max) : '')

/** Returns a 429 Response when the limit is exceeded, otherwise null */
export function limited(req: Request, kind: keyof typeof LIMITS) {
    const [n, ms] = LIMITS[kind]
    const r = rateLimit(`${kind}:${clientIp(req)}`, n, ms)
    return r.ok ? null : tooMany(r.retryAfter)
}
