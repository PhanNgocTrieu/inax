import { notFound } from 'next/navigation'
import { Crumbs } from '@/components/ui/Crumbs'
import { fmt, num } from '@/lib/format'
import { QuoteAccept } from '@/features/quotes/QuoteAccept'
import { payloadClient } from '@/lib/payload'
import { depositAmount } from '@/features/checkout/pricing'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Báo giá', robots: { index: false } }

const STATUS: Record<string, string> = {
    draft: 'Nháp',
    sent: 'Chờ xác nhận',
    accepted: 'Đã chấp nhận',
    expired: 'Hết hạn',
    converted: 'Đã đặt hàng',
}

export default async function QuotePage({
    params,
    searchParams,
}: {
    params: Promise<{ code: string }>
    searchParams: Promise<{ t?: string }>
}) {
    const [{ code }, { t }] = await Promise.all([params, searchParams])
    const payload = await payloadClient()
    const { docs } = await payload.find({
        collection: 'quotes',
        where: { code: { equals: code } },
        limit: 1,
        depth: 0,
        overrideAccess: true,
    })
    const q = docs[0]
    if (!q || !t || q.accessToken !== t || q.status === 'draft') notFound()
    const expired =
        q.status === 'expired' || (q.validUntil ? new Date(q.validUntil) < new Date() : false)
    const total = q.total || 0
    const deposit = depositAmount(total, q.depositPercent)
    const date = (d?: string | null) => (d ? new Date(d).toLocaleDateString('vi-VN') : '')
    return (
        <>
            <div className="container page-head">
                <Crumbs items={[['Báo giá'], [q.code || '']]} />
                <p className="eyebrow">
                    Báo giá {q.code} ·{' '}
                    {expired && q.status !== 'converted' ? 'Hết hạn' : STATUS[q.status]}
                </p>
                <h1 className="display h2" style={{ marginTop: 12 }}>
                    Báo giá cho {q.customerName}
                </h1>
                <p className="lead">
                    {q.projectName ? `Công trình: ${q.projectName} · ` : ''}Ngày lập{' '}
                    {date(q.createdAt)}
                    {q.validUntil ? ` · Hiệu lực đến ${date(q.validUntil)}` : ''}
                </p>
            </div>
            <div className="container quote-page">
                <div className="order-card" style={{ margin: 0 }}>
                    <table className="quote-table">
                        <thead>
                            <tr>
                                <th>Hạng mục</th>
                                <th>SL</th>
                                <th>Đơn giá</th>
                                <th>Thành tiền</th>
                            </tr>
                        </thead>
                        <tbody>
                            {(q.items || []).map((i) => (
                                <tr key={i.id}>
                                    <td>
                                        <b>{i.name}</b>
                                        <small>
                                            {[i.size, i.finish].filter(Boolean).join(' · ')}
                                        </small>
                                    </td>
                                    <td>
                                        {num(i.qty)} {i.unit}
                                    </td>
                                    <td>{fmt(i.unitPrice || 0)}</td>
                                    <td>{fmt(i.lineTotal || 0)}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                    <div className="sum-row" style={{ marginTop: 16 }}>
                        <span className="muted">Tạm tính</span>
                        <span>{fmt(q.subtotal || 0)}</span>
                    </div>
                    {q.discountPercent ? (
                        <div className="sum-row">
                            <span className="muted">Đã áp dụng chiết khấu</span>
                            <span>{q.discountPercent}%</span>
                        </div>
                    ) : null}
                    <div className="sum-row">
                        <span className="muted">Vận chuyển</span>
                        <span>{q.shippingFee ? fmt(q.shippingFee) : 'Miễn phí'}</span>
                    </div>
                    <div className="sum-row sum-row--total">
                        <span>Tổng cộng (đã gồm VAT)</span>
                        <span>{fmt(total)}</span>
                    </div>
                    {q.terms && (
                        <p
                            className="muted"
                            style={{ fontSize: 13, marginTop: 16, whiteSpace: 'pre-line' }}
                        >
                            {q.terms}
                        </p>
                    )}
                </div>
                <aside className="summary">
                    <h3>Xác nhận đặt hàng</h3>
                    {q.status === 'converted' || !expired ? (
                        <QuoteAccept
                            code={q.code || ''}
                            t={t}
                            converted={q.status === 'converted'}
                            deposit={fmt(deposit)}
                            depositPercent={q.depositPercent ?? 30}
                            total={fmt(total)}
                        />
                    ) : (
                        <p className="muted">
                            Báo giá đã hết hạn. Vui lòng liên hệ chuyên viên để được cập nhật giá
                            mới.
                        </p>
                    )}
                </aside>
            </div>
        </>
    )
}
