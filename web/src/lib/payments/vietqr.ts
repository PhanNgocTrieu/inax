import type { Setting } from '@/payload-types'

/** VietQR (napas) bank-transfer QR image – uses vietqr.io's free image service */
export function vietqrImage(s: Setting, amount: number, content: string) {
    if (!s.bankCode || !s.bankAccount) return null
    const q = new URLSearchParams({
        amount: String(Math.round(amount)),
        addInfo: content,
        accountName: s.bankAccountName || '',
    })
    return `https://img.vietqr.io/image/${encodeURIComponent(s.bankCode)}-${encodeURIComponent(s.bankAccount)}-compact2.png?${q}`
}
