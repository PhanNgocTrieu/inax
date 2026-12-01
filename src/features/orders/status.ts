/** Order state machine (pure, client-safe) */
import { ONLINE_GATEWAYS, type PayMethod } from '@/features/payments/methods'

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

export const ORDER_STATUS_VI: Record<string, string> = {
    pending_payment: 'Chờ thanh toán',
    deposit_paid: 'Đã đặt cọc',
    paid: 'Đã thanh toán',
    pending_confirm: 'Chờ xác nhận',
    processing: 'Đang chuẩn bị hàng',
    shipping: 'Đang giao',
    completed: 'Hoàn tất',
    failed: 'Thanh toán thất bại',
    cancelled: 'Đã hủy',
}
