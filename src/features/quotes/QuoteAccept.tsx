'use client'
import { useState } from 'react'
import { Icon } from '@/components/ui/Sprite'

export function QuoteAccept({
    code,
    t,
    converted,
    deposit,
    depositPercent,
    total,
}: {
    code: string
    t: string
    converted: boolean
    deposit: string
    depositPercent: number
    total: string
}) {
    const [pay, setPay] = useState<'deposit' | 'bank'>('deposit')
    const [busy, setBusy] = useState(false)
    const [err, setErr] = useState<string | null>(null)
    const go = async () => {
        setBusy(true)
        setErr(null)
        try {
            const r = await fetch('/api/shop/quote/accept', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ code, t, pay }),
            })
            const j = await r.json()
            if (!r.ok) throw new Error(j.error || 'Không xác nhận được báo giá')
            window.location.href = j.redirect
        } catch (e) {
            setErr((e as Error).message)
            setBusy(false)
        }
    }
    if (converted)
        return (
            <button className="btn btn--primary btn--block" disabled={busy} onClick={go}>
                Xem đơn hàng <Icon name="arrow" />
            </button>
        )
    return (
        <>
            <div className="radio-cards">
                <label className="rc">
                    <input
                        type="radio"
                        name="qpay"
                        checked={pay === 'deposit'}
                        onChange={() => setPay('deposit')}
                    />
                    <div>
                        <b>Đặt cọc {depositPercent}%</b>
                        <span>Chuyển khoản {deposit}, phần còn lại khi giao hàng</span>
                    </div>
                </label>
                <label className="rc">
                    <input
                        type="radio"
                        name="qpay"
                        checked={pay === 'bank'}
                        onChange={() => setPay('bank')}
                    />
                    <div>
                        <b>Thanh toán toàn bộ</b>
                        <span>Chuyển khoản {total} qua VietQR</span>
                    </div>
                </label>
            </div>
            {err && <p style={{ color: 'var(--danger)', fontSize: 13, marginTop: 12 }}>{err}</p>}
            <button
                className="btn btn--primary btn--block"
                style={{ marginTop: 20 }}
                disabled={busy}
                onClick={go}
            >
                {busy ? 'Đang xử lý…' : 'Chấp nhận báo giá & đặt hàng'} <Icon name="arrow" />
            </button>
            <p className="muted" style={{ fontSize: 12, marginTop: 10 }}>
                Đơn hàng được tạo với đúng giá trong báo giá. Mã QR chuyển khoản hiện ở bước tiếp
                theo.
            </p>
        </>
    )
}
