/** Payment methods: ids, online gateways and display info (client-safe) */

export type PayMethod = 'vnpay' | 'momo' | 'zalopay' | 'card' | 'bank' | 'deposit' | 'cod'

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

export const PAY_INFO: Record<string, { name: string; desc: string; logo: string; color: string }> =
    {
        vnpay: {
            name: 'VNPAY',
            desc: 'Thẻ ATM nội địa, QR ngân hàng, Internet Banking',
            logo: 'VNPAY',
            color: '#005baa',
        },
        momo: {
            name: 'Ví MoMo',
            desc: 'Quét mã hoặc mở ứng dụng MoMo',
            logo: 'MoMo',
            color: '#a50064',
        },
        zalopay: {
            name: 'ZaloPay',
            desc: 'Thanh toán qua ứng dụng ZaloPay',
            logo: 'ZaloPay',
            color: '#0068ff',
        },
        card: {
            name: 'Thẻ quốc tế',
            desc: 'Visa, Mastercard, JCB – qua cổng VNPAY',
            logo: 'VISA',
            color: '#1a1f71',
        },
        bank: {
            name: 'Chuyển khoản ngân hàng (VietQR)',
            desc: 'Quét mã QR – xác nhận tự động',
            logo: 'VietQR',
            color: '#2c5446',
        },
        deposit: {
            name: 'Đặt cọc',
            desc: 'Dành cho đơn công trình – thanh toán phần còn lại khi nhận hàng',
            logo: 'Cọc',
            color: '#a8714a',
        },
        cod: {
            name: 'Thanh toán khi nhận hàng (COD)',
            desc: 'Kiểm tra hàng rồi thanh toán',
            logo: 'COD',
            color: '#555',
        },
    }
