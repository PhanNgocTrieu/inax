import { recordPayment } from '@/lib/shop'
import { safeEqual } from '@/lib/payments/sig'
import { getP, json } from '../_util'

/**
 * Webhook biến động số dư (định dạng SePay – https://docs.sepay.vn/tich-hop-webhooks.html).
 * Khách chuyển khoản với nội dung chứa mã đơn (GHyymmddxxxx) → đơn tự cập nhật.
 * Chuyển thiếu: cộng dồn, đơn giữ trạng thái chờ đến khi đủ số tiền cần trả.
 */
export async function POST(req: Request) {
  const key = process.env.SEPAY_API_KEY
  const auth = req.headers.get('authorization') || ''
  if (!key || !safeEqual(Buffer.from(auth).toString('hex'), Buffer.from(`Apikey ${key}`).toString('hex'))) return json({ success: false }, 401)
  const b = await req.json().catch(() => ({}))
  if (b.transferType !== 'in') return json({ success: true })
  const code = String(b.content || b.description || '').toUpperCase().replace(/\s/g, '').match(/GH\d{10}/)?.[0]
  if (!code) return json({ success: true, note: 'no order code' })
  const amount = Number(b.transferAmount)
  if (!(amount > 0)) return json({ success: true, note: 'no amount' })
  const r = await recordPayment(await getP(), code, { provider: 'bank', amount, success: true, transactionId: String(b.id ?? b.referenceCode), raw: b })
  return json({ success: true, status: r.status })
}
