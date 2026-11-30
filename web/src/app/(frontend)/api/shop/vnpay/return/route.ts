import { recordPayment, siteUrl } from '@/lib/shop'
import { vnpayVerify } from '@/lib/payments/vnpay'
import { getP, orderUrl } from '../../_util'

/**
 * Trình duyệt quay về từ VNPAY. IPN mới là nguồn xác nhận chính; ở đây chỉ ghi nhận khi
 * chữ ký hợp lệ VÀ số tiền khớp (idempotent với IPN nhờ sổ cái giao dịch).
 */
export async function GET(req: Request) {
  const v = vnpayVerify(new URL(req.url).searchParams)
  const base = siteUrl(req)
  if (!v.valid) return Response.redirect(`${base}/dat-hang/loi?reason=signature`)
  const payload = await getP()
  const { docs } = await payload.find({ collection: 'orders', where: { code: { equals: v.code } }, limit: 1, overrideAccess: true, depth: 0 })
  const o = docs[0]
  if (!o) return Response.redirect(`${base}/dat-hang/loi`)
  await recordPayment(payload, v.code, { provider: 'vnpay', amount: v.amount, success: v.success, transactionId: v.transactionId, raw: v.raw, expectedAmount: o.amountDue || o.total })
  return Response.redirect(orderUrl(base, o.code, o.accessToken))
}
