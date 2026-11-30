import { getPayload } from 'payload'
import config from '@payload-config'
import { clientIp } from '@/lib/shop'
import { LIMITS, rateLimit, tooMany } from '@/lib/rateLimit'

export const getP = () => getPayload({ config })
export const json = (data: unknown, status = 200) => Response.json(data, { status })
export const mockAllowed = () => process.env.PAYMENT_MOCK === '1' || process.env.NODE_ENV !== 'production'
export const orderUrl = (base: string, code: string, token?: string | null) => `${base}/dat-hang/${code}${token ? `?t=${token}` : ''}`
export const str = (v: unknown, max = 200) => (typeof v === 'string' ? v.trim().slice(0, max) : '')

/** Trả Response 429 nếu vượt giới hạn, ngược lại null */
export function limited(req: Request, kind: keyof typeof LIMITS) {
  const [n, ms] = LIMITS[kind]
  const r = rateLimit(`${kind}:${clientIp(req)}`, n, ms)
  return r.ok ? null : tooMany(r.retryAfter)
}
