import crypto from 'crypto'

/** Constant-time comparison of hex signatures (prevents timing attacks) */
export function safeEqual(a: string, b: string) {
    const x = Buffer.from(String(a || '').toLowerCase()),
        y = Buffer.from(String(b || '').toLowerCase())
    return x.length === y.length && x.length > 0 && crypto.timingSafeEqual(x, y)
}
