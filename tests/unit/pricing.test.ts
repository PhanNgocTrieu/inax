// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { canTransition, pendingTtlMinutes, statusAfterPayment } from '@/features/orders/status'
import {
    couponDiscount,
    depositAmount,
    normalizeQty,
    shippingFee,
} from '@/features/checkout/pricing'

describe('normalizeQty – làm tròn theo quy cách bán', () => {
    const tile = { unit: 'm²', boxM2: 1.44 }
    it('làm tròn lên bội số m²/hộp', () => {
        expect(normalizeQty(1, tile)).toBe(1.44)
        expect(normalizeQty(1.44, tile)).toBe(1.44)
        expect(normalizeQty(1.45, tile)).toBe(2.88)
        expect(normalizeQty(25, tile)).toBe(25.92) // 18 boxes
        expect(normalizeQty(0.001, tile)).toBe(1.44)
    })
    it('không cộng thêm hộp do sai số dấu phẩy động', () => {
        expect(normalizeQty(27.36, tile)).toBe(27.36) // 19 boxes
        expect(normalizeQty(2.56 * 3, { unit: 'm²', boxM2: 2.56 })).toBe(7.68)
    })
    it('đơn vị nguyên (cái/bộ) làm tròn lên số nguyên', () => {
        expect(normalizeQty(1.2, { unit: 'cái' })).toBe(2)
        expect(normalizeQty(3, { unit: 'bộ' })).toBe(3)
    })
    it('m / m² không quy cách giữ 2 chữ số', () => {
        expect(normalizeQty(3.456, { unit: 'm' })).toBe(3.46)
    })
    it('từ chối số lượng không hợp lệ', () => {
        for (const v of [0, -1, 'abc', NaN, Infinity, null]) expect(normalizeQty(v, tile)).toBe(0)
    })
})

describe('shippingFee', () => {
    const s = { freeShipThreshold: 5_000_000, innerCityFee: 150_000, provinceFee: 450_000 }
    it('tính theo phương thức và ngưỡng miễn phí', () => {
        expect(shippingFee(s, 'pickup', 1)).toBe(0)
        expect(shippingFee(s, 'tinh', 99_000_000)).toBe(450_000)
        expect(shippingFee(s, 'dn', 4_999_999)).toBe(150_000)
        expect(shippingFee(s, 'dn', 5_000_000)).toBe(0)
    })
})

describe('couponDiscount', () => {
    const base = { code: 'X', type: 'percent' as const, value: 10, active: true }
    const now = new Date('2026-12-01T00:00:00Z')
    it('phần trăm có giảm tối đa', () => {
        expect(couponDiscount({ ...base, maxDiscount: 50_000 }, 1_000_000, now)).toEqual({
            discount: 50_000,
        })
    })
    it('số tiền cố định không vượt tạm tính', () => {
        expect(couponDiscount({ ...base, type: 'fixed', value: 500_000 }, 200_000, now)).toEqual({
            discount: 200_000,
        })
    })
    it('các trường hợp không hợp lệ', () => {
        expect(couponDiscount(null, 1, now).error).toBeTruthy()
        expect(couponDiscount({ ...base, active: false }, 1, now).error).toBeTruthy()
        expect(
            couponDiscount({ ...base, expiresAt: '2026-11-30T00:00:00Z' }, 1, now).error,
        ).toBeTruthy()
        expect(couponDiscount({ ...base, startsAt: '2026-12-02T00:00:00Z' }, 1, now).error).toMatch(
            /chưa đến/,
        )
        expect(couponDiscount({ ...base, usageLimit: 5, usedCount: 5 }, 1, now).error).toMatch(
            /hết lượt/,
        )
        expect(couponDiscount({ ...base, minSubtotal: 1_000_000 }, 999_999, now).error).toMatch(
            /đơn từ/,
        )
    })
})

describe('Máy trạng thái đơn', () => {
    it('cho phép luồng chuẩn', () => {
        expect(canTransition('pending_payment', 'paid')).toBe(true)
        expect(canTransition('paid', 'processing')).toBe(true)
        expect(canTransition('processing', 'shipping')).toBe(true)
        expect(canTransition('shipping', 'completed')).toBe(true)
        expect(canTransition('failed', 'paid')).toBe(true)
    })
    it('chặn bước nhảy sai', () => {
        expect(canTransition('pending_payment', 'completed')).toBe(false)
        expect(canTransition('cancelled', 'paid')).toBe(false)
        expect(canTransition('completed', 'cancelled')).toBe(false)
        expect(canTransition('shipping', 'cancelled')).toBe(false)
    })
})

describe('statusAfterPayment', () => {
    const o = { status: 'pending_payment' as const, total: 1_000_000, amountDue: 300_000 }
    it('cọc rồi trả đủ', () => {
        expect(statusAfterPayment(o, 300_000, true)).toBe('deposit_paid')
        expect(statusAfterPayment({ ...o, status: 'deposit_paid' }, 1_000_000, true)).toBe('paid')
    })
    it('trả thiếu vẫn chờ, thất bại khi chưa trả gì', () => {
        expect(statusAfterPayment(o, 100_000, true)).toBe('pending_payment')
        expect(statusAfterPayment(o, 0, false)).toBe('failed')
    })
    it('không đụng đơn đã vào giai đoạn giao/hủy', () => {
        expect(statusAfterPayment({ ...o, status: 'processing' }, 1_000_000, true)).toBe(
            'processing',
        )
        expect(statusAfterPayment({ ...o, status: 'cancelled' }, 1_000_000, true)).toBe('cancelled')
    })
})

it('depositAmount & pendingTtlMinutes', () => {
    expect(depositAmount(1_000_001, 30)).toBe(300_000)
    expect(pendingTtlMinutes('vnpay')).toBe(60)
    expect(pendingTtlMinutes('bank')).toBe(48 * 60)
})
