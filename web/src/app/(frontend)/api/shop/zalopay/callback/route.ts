import { recordPayment } from '@/lib/shop'
import { zalopayVerify } from '@/lib/payments/zalopay'
import { getP } from '../../_util'

/** Callback ZaloPay: return_code 1 = thành công, 2 = trùng (đã xử lý), -1 = sai mac, 0 = lỗi (ZaloPay gọi lại) */
export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}))
  try {
    const v = zalopayVerify(body)
    if (!v.valid) return Response.json({ return_code: -1, return_message: 'mac not equal' })
    const payload = await getP()
    const { docs } = await payload.find({ collection: 'orders', where: { code: { equals: v.code } }, limit: 1, overrideAccess: true, depth: 0 })
    const o = docs[0]
    if (!o) return Response.json({ return_code: 2, return_message: 'order not found' })
    const r = await recordPayment(payload, v.code, { provider: 'zalopay', amount: v.amount, success: true, transactionId: v.transactionId, raw: body, expectedAmount: o.amountDue || o.total })
    if (r.status === 'duplicate') return Response.json({ return_code: 2, return_message: 'duplicate' })
    return Response.json({ return_code: 1, return_message: 'success' })
  } catch {
    return Response.json({ return_code: 0, return_message: 'error' })
  }
}
