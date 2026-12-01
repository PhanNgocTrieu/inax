/**
 * Simple in-memory rate limiter (sliding window).
 * Enough for 1 instance; with multiple instances switch to Redis/Cloudflare rate limiting.
 */
const buckets = new Map<string, number[]>()
let lastSweep = Date.now()

export function rateLimit(key: string, limit: number, windowMs: number, now = Date.now()) {
    // For automated tests only; has no effect in production
    if (process.env.RATE_LIMIT_DISABLED === '1' && process.env.NODE_ENV !== 'production')
        return { ok: true, retryAfter: 0 }
    if (now - lastSweep > 60_000) {
        for (const [k, v] of buckets)
            if (!v.length || now - v[v.length - 1] > windowMs * 2) buckets.delete(k)
        lastSweep = now
    }
    const hits = (buckets.get(key) || []).filter((t) => now - t < windowMs)
    const ok = hits.length < limit
    if (ok) hits.push(now)
    buckets.set(key, hits)
    return { ok, retryAfter: ok ? 0 : Math.ceil((windowMs - (now - hits[0])) / 1000) }
}

export const LIMITS = {
    checkout: [10, 10 * 60_000],
    request: [6, 10 * 60_000],
    lookup: [10, 10 * 60_000],
    price: [120, 60_000],
    quote: [10, 10 * 60_000],
} as const

export function tooMany(retryAfter: number) {
    return Response.json(
        { error: 'Bạn thao tác quá nhanh, vui lòng thử lại sau ít phút.' },
        { status: 429, headers: { 'Retry-After': String(retryAfter) } },
    )
}
