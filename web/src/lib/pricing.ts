/**
 * Sales logic as pure functions (no I/O) – easy to unit test.
 * All amounts are integer VND, VAT included.
 */

export type ShipMethod = 'dn' | 'tinh' | 'pickup'
export type PayMethod = 'vnpay' | 'momo' | 'zalopay' | 'card' | 'bank' | 'deposit' | 'cod'
export type OrderStatus =
    | 'pending_payment'
    | 'deposit_paid'
    | 'paid'
    | 'pending_confirm'
    | 'processing'
    | 'shipping'
    | 'completed'
    | 'failed'
    | 'cancelled'

export const ONLINE_GATEWAYS: PayMethod[] = ['vnpay', 'momo', 'zalopay', 'card']
export const PAY_METHODS: PayMethod[] = [
    'vnpay',
    'momo',
    'zalopay',
    'card',
    'bank',
    'deposit',
    'cod',
]

/** Units sold whole only (no 0.5 pieces) */
const WHOLE_UNITS = ['cái', 'bộ', 'thùng', 'hộp']

const round2 = (n: number) => Math.round(n * 100) / 100

/**
 * Normalize quantity to the selling unit:
 * - Sold per m² with a box size ⇒ round UP to a multiple of m²/box (no partial boxes).
 * - Whole units (piece, set…) ⇒ round up to an integer.
 * - Others (m², m) ⇒ 2 decimal places.
 * Returns 0 if invalid.
 */
export function normalizeQty(
    qty: unknown,
    p: { unit?: string | null; boxM2?: number | null },
): number {
    const q = Number(qty)
    if (!Number.isFinite(q) || q <= 0) return 0
    if (p.boxM2 && p.boxM2 > 0 && p.unit === 'm²') {
        const boxes = Math.ceil(round2(q / p.boxM2) - 1e-9)
        return round2(Math.max(1, boxes) * p.boxM2)
    }
    if (p.unit && WHOLE_UNITS.includes(p.unit)) return Math.max(1, Math.ceil(q - 1e-9))
    return Math.max(0.01, round2(q))
}

/** Matching number of boxes (null if the product is not sold by the box) */
export function boxesFor(qty: number, boxM2?: number | null) {
    return boxM2 ? Math.round(qty / boxM2) : null
}

export type FeeSettings = {
    freeShipThreshold?: number | null
    innerCityFee?: number | null
    provinceFee?: number | null
}
export function shippingFee(s: FeeSettings, method: ShipMethod, subtotal: number) {
    if (method === 'pickup') return 0
    if (method === 'tinh') return s.provinceFee ?? 450000
    return subtotal >= (s.freeShipThreshold ?? 5000000) ? 0 : (s.innerCityFee ?? 150000)
}

export type CouponLike = {
    code: string
    type: 'percent' | 'fixed'
    value: number
    active?: boolean | null
    maxDiscount?: number | null
    minSubtotal?: number | null
    usageLimit?: number | null
    usedCount?: number | null
    expiresAt?: string | null
    startsAt?: string | null
}
export const fmtVnd = (n: number) => new Intl.NumberFormat('vi-VN').format(Math.round(n)) + '₫'

/** Compute a coupon's discount. Returns { discount } or { error } */
export function couponDiscount(
    c: CouponLike | null | undefined,
    subtotal: number,
    now = new Date(),
): { discount: number; error?: string } {
    const invalid = { discount: 0, error: 'Mã giảm giá không hợp lệ hoặc đã hết hạn' }
    if (!c || !c.active) return invalid
    if (c.expiresAt && new Date(c.expiresAt) < now) return invalid
    if (c.startsAt && new Date(c.startsAt) > now)
        return { discount: 0, error: 'Mã giảm giá chưa đến thời gian áp dụng' }
    if (c.usageLimit && (c.usedCount ?? 0) >= c.usageLimit)
        return { discount: 0, error: 'Mã giảm giá đã hết lượt sử dụng' }
    if (subtotal < (c.minSubtotal ?? 0))
        return { discount: 0, error: `Mã áp dụng cho đơn từ ${fmtVnd(c.minSubtotal ?? 0)}` }
    let d = c.type === 'percent' ? Math.round((subtotal * c.value) / 100) : Math.round(c.value)
    if (c.maxDiscount) d = Math.min(d, c.maxDiscount)
    return { discount: Math.max(0, Math.min(d, subtotal)) }
}

export function depositAmount(total: number, percent?: number | null) {
    return Math.round((total * (percent ?? 30)) / 100)
}

/* ---------------- Order state machine ---------------- */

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

/** Statuses in which an order is "committed": stock reserved + coupon use counted */
export const COMMITTED_STATUSES: OrderStatus[] = [
    'pending_confirm',
    'deposit_paid',
    'paid',
    'processing',
    'shipping',
    'completed',
]
export const isCommitted = (s?: string | null) => COMMITTED_STATUSES.includes(s as OrderStatus)

/** Payment status after accumulating the amount paid */
export function statusAfterPayment(
    o: { status: OrderStatus; total: number; amountDue?: number | null },
    paidAmount: number,
    lastSuccess: boolean,
): OrderStatus {
    const lateStage = ['processing', 'shipping', 'completed', 'cancelled'].includes(o.status)
    if (lateStage) return o.status
    if (paidAmount >= o.total) return canTransition(o.status, 'paid') ? 'paid' : o.status
    if (paidAmount > 0 && paidAmount >= (o.amountDue || o.total))
        return canTransition(o.status, 'deposit_paid') ? 'deposit_paid' : o.status
    if (!lastSuccess && paidAmount === 0 && o.status === 'pending_payment') return 'failed'
    return o.status
}

/** How long an order awaiting payment is held (minutes) before auto-cancel */
export function pendingTtlMinutes(pay?: string | null) {
    return pay && ONLINE_GATEWAYS.includes(pay as PayMethod) ? 60 : 48 * 60
}
