/**
 * Logic bán hàng dạng hàm thuần (không I/O) – dễ unit test.
 * Mọi số tiền là số nguyên VND, đã gồm VAT.
 */

export type ShipMethod = 'dn' | 'tinh' | 'pickup'
export type PayMethod = 'vnpay' | 'momo' | 'zalopay' | 'card' | 'bank' | 'deposit' | 'cod'
export type OrderStatus =
  | 'pending_payment' | 'deposit_paid' | 'paid' | 'pending_confirm'
  | 'processing' | 'shipping' | 'completed' | 'failed' | 'cancelled'

export const ONLINE_GATEWAYS: PayMethod[] = ['vnpay', 'momo', 'zalopay', 'card']
export const PAY_METHODS: PayMethod[] = ['vnpay', 'momo', 'zalopay', 'card', 'bank', 'deposit', 'cod']

/** Đơn vị bán nguyên (không bán lẻ 0,5 cái) */
const WHOLE_UNITS = ['cái', 'bộ', 'thùng', 'hộp']

const round2 = (n: number) => Math.round(n * 100) / 100

/**
 * Chuẩn hóa số lượng theo quy cách bán:
 * - Bán theo m² có quy cách hộp ⇒ làm tròn LÊN bội số m²/hộp (không bán lẻ hộp).
 * - Đơn vị nguyên (cái, bộ…) ⇒ làm tròn lên số nguyên.
 * - Còn lại (m², m) ⇒ 2 chữ số thập phân.
 * Trả về 0 nếu không hợp lệ.
 */
export function normalizeQty(qty: unknown, p: { unit?: string | null; boxM2?: number | null }): number {
  const q = Number(qty)
  if (!Number.isFinite(q) || q <= 0) return 0
  if (p.boxM2 && p.boxM2 > 0 && p.unit === 'm²') {
    const boxes = Math.ceil(round2(q / p.boxM2) - 1e-9)
    return round2(Math.max(1, boxes) * p.boxM2)
  }
  if (p.unit && WHOLE_UNITS.includes(p.unit)) return Math.max(1, Math.ceil(q - 1e-9))
  return Math.max(0.01, round2(q))
}

/** Số hộp tương ứng (null nếu SP không bán theo hộp) */
export function boxesFor(qty: number, boxM2?: number | null) {
  return boxM2 ? Math.round(qty / boxM2) : null
}

export type FeeSettings = { freeShipThreshold?: number | null; innerCityFee?: number | null; provinceFee?: number | null }
export function shippingFee(s: FeeSettings, method: ShipMethod, subtotal: number) {
  if (method === 'pickup') return 0
  if (method === 'tinh') return s.provinceFee ?? 450000
  return subtotal >= (s.freeShipThreshold ?? 5000000) ? 0 : s.innerCityFee ?? 150000
}

export type CouponLike = {
  code: string; type: 'percent' | 'fixed'; value: number; active?: boolean | null
  maxDiscount?: number | null; minSubtotal?: number | null; usageLimit?: number | null; usedCount?: number | null
  expiresAt?: string | null; startsAt?: string | null
}
export const fmtVnd = (n: number) => new Intl.NumberFormat('vi-VN').format(Math.round(n)) + '₫'

/** Tính giảm giá của một mã. Trả { discount } hoặc { error } */
export function couponDiscount(c: CouponLike | null | undefined, subtotal: number, now = new Date()): { discount: number; error?: string } {
  const invalid = { discount: 0, error: 'Mã giảm giá không hợp lệ hoặc đã hết hạn' }
  if (!c || !c.active) return invalid
  if (c.expiresAt && new Date(c.expiresAt) < now) return invalid
  if (c.startsAt && new Date(c.startsAt) > now) return { discount: 0, error: 'Mã giảm giá chưa đến thời gian áp dụng' }
  if (c.usageLimit && (c.usedCount ?? 0) >= c.usageLimit) return { discount: 0, error: 'Mã giảm giá đã hết lượt sử dụng' }
  if (subtotal < (c.minSubtotal ?? 0)) return { discount: 0, error: `Mã áp dụng cho đơn từ ${fmtVnd(c.minSubtotal ?? 0)}` }
  let d = c.type === 'percent' ? Math.round((subtotal * c.value) / 100) : Math.round(c.value)
  if (c.maxDiscount) d = Math.min(d, c.maxDiscount)
  return { discount: Math.max(0, Math.min(d, subtotal)) }
}

export function depositAmount(total: number, percent?: number | null) {
  return Math.round((total * (percent ?? 30)) / 100)
}

/* ---------------- Máy trạng thái đơn hàng ---------------- */

export const ORDER_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  pending_payment: ['paid', 'deposit_paid', 'failed', 'cancelled'],
  pending_confirm: ['processing', 'paid', 'cancelled'],
  failed: ['paid', 'deposit_paid', 'pending_payment', 'cancelled'],
  deposit_paid: ['paid', 'processing', 'cancelled'],
  paid: ['processing', 'cancelled'],
  processing: ['shipping', 'cancelled'],
  shipping: ['completed'],
  completed: [],
  cancelled: [],
}
export function canTransition(from: OrderStatus, to: OrderStatus) {
  return from === to || ORDER_TRANSITIONS[from]?.includes(to) === true
}

/** Trạng thái mà đơn đã "chốt": giữ kho + tính lượt mã giảm giá */
export const COMMITTED_STATUSES: OrderStatus[] = ['pending_confirm', 'deposit_paid', 'paid', 'processing', 'shipping', 'completed']
export const isCommitted = (s?: string | null) => COMMITTED_STATUSES.includes(s as OrderStatus)

/** Trạng thái thanh toán sau khi cộng dồn số tiền đã trả */
export function statusAfterPayment(o: { status: OrderStatus; total: number; amountDue?: number | null }, paidAmount: number, lastSuccess: boolean): OrderStatus {
  const lateStage = ['processing', 'shipping', 'completed', 'cancelled'].includes(o.status)
  if (lateStage) return o.status
  if (paidAmount >= o.total) return canTransition(o.status, 'paid') ? 'paid' : o.status
  if (paidAmount > 0 && paidAmount >= (o.amountDue || o.total)) return canTransition(o.status, 'deposit_paid') ? 'deposit_paid' : o.status
  if (!lastSuccess && paidAmount === 0 && o.status === 'pending_payment') return 'failed'
  return o.status
}

/** Thời hạn giữ đơn chờ thanh toán (phút) trước khi tự hủy */
export function pendingTtlMinutes(pay?: string | null) {
  return pay && ONLINE_GATEWAYS.includes(pay as PayMethod) ? 60 : 48 * 60
}
