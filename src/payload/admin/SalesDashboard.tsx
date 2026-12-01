import { getPayload } from 'payload'
import config from '@payload-config'
import { PAY_INFO } from '@/features/payments/methods'
import { fmtVnd } from '@/lib/format'

/**
 * Sales dashboard – shown at the top of /admin (admin.components.beforeDashboard).
 * Server component: queries directly via the Local API, selecting only the needed fields.
 */
const REVENUE_STATUSES = [
    'deposit_paid',
    'paid',
    'pending_confirm',
    'processing',
    'shipping',
    'completed',
]
const DAY = 86400e3

/** Load & aggregate figures (kept out of the component so rendering stays pure) */
async function loadDashboard(now = Date.now()) {
    const payload = await getPayload({ config })
    const since30 = new Date(now - 30 * DAY).toISOString(),
        since60 = new Date(now - 60 * DAY).toISOString(),
        since90 = new Date(now - 90 * DAY).toISOString()
    const [orders, todo, newLeads, leads90, quotesSent, lowStock] = await Promise.all([
        payload.find({
            collection: 'orders',
            where: { createdAt: { greater_than: since90 } },
            limit: 5000,
            pagination: false,
            depth: 0,
            select: {
                total: true,
                status: true,
                createdAt: true,
                items: true,
                paymentMethod: true,
            },
        }),
        payload.find({
            collection: 'orders',
            where: { status: { in: ['pending_confirm', 'paid', 'deposit_paid', 'processing'] } },
            limit: 200,
            pagination: false,
            depth: 0,
            select: { status: true },
        }),
        payload.count({
            collection: 'requests',
            where: { status: { equals: 'new' }, type: { not_equals: 'newsletter' } },
        }),
        payload.find({
            collection: 'requests',
            where: {
                createdAt: { greater_than: since90 },
                type: { in: ['quote', 'sample', 'visit'] },
            },
            limit: 5000,
            pagination: false,
            depth: 0,
            select: { status: true },
        }),
        payload.count({ collection: 'quotes', where: { status: { equals: 'sent' } } }),
        payload.find({
            collection: 'products',
            where: { published: { equals: true }, stock: { less_than_equal: 10 } },
            limit: 8,
            depth: 0,
            sort: 'stock',
            select: { name: true, stock: true, unit: true },
        }),
    ])

    const sold = orders.docs.filter((o) => REVENUE_STATUSES.includes(o.status))
    const in30 = sold.filter((o) => o.createdAt >= since30),
        prev30 = sold.filter((o) => o.createdAt >= since60 && o.createdAt < since30)
    const revenue = in30.reduce((s, o) => s + (o.total || 0), 0),
        revenuePrev = prev30.reduce((s, o) => s + (o.total || 0), 0)
    const trend = revenuePrev ? Math.round(((revenue - revenuePrev) / revenuePrev) * 100) : null
    const aov = in30.length ? Math.round(revenue / in30.length) : 0
    const leadsWon = leads90.docs.filter((r) => r.status === 'won').length
    const conv = leads90.docs.length ? Math.round((leadsWon / leads90.docs.length) * 100) : 0
    const count = (s: string) => todo.docs.filter((o) => o.status === s).length

    // Revenue per day (30 days, Vietnam time)
    const days = Array.from({ length: 30 }, (_, i) =>
        new Date(now - (29 - i) * DAY + 7 * 3600e3).toISOString().slice(0, 10),
    )
    const byDay = new Map(days.map((d) => [d, 0]))
    for (const o of in30) {
        const d = new Date(new Date(o.createdAt).getTime() + 7 * 3600e3).toISOString().slice(0, 10)
        if (byDay.has(d)) byDay.set(d, byDay.get(d)! + o.total)
    }
    const maxDay = Math.max(1, ...byDay.values())

    // Top products over 90 days by revenue
    const top = new Map<string, { qty: number; amount: number; unit: string }>()
    for (const o of sold)
        for (const it of o.items || []) {
            const t = top.get(it.name) || { qty: 0, amount: 0, unit: it.unit || '' }
            t.qty += it.qty
            t.amount += it.lineTotal
            top.set(it.name, t)
        }
    const topList = [...top.entries()].sort((a, b) => b[1].amount - a[1].amount).slice(0, 6)
    const byPay = new Map<string, number>()
    for (const o of in30)
        byPay.set(o.paymentMethod || 'khác', (byPay.get(o.paymentMethod || 'khác') || 0) + o.total)

    return {
        revenue,
        trend,
        in30,
        aov,
        newLeads,
        conv,
        quotesSent,
        count,
        byDay,
        maxDay,
        byPay,
        topList,
        lowStock,
    }
}

export async function SalesDashboard() {
    const {
        revenue,
        trend,
        in30,
        aov,
        newLeads,
        conv,
        quotesSent,
        count,
        byDay,
        maxDay,
        byPay,
        topList,
        lowStock,
    } = await loadDashboard()
    const link = (path: string) => `/admin/collections/${path}`
    const statusLink = (s: string) => link(`orders?where[status][equals]=${s}`)
    return (
        <section className="gh-dash" aria-label="Tổng quan bán hàng">
            <div className="gh-dash__head">
                <h2>Tổng quan bán hàng</h2>
                <span>30 ngày gần nhất</span>
            </div>
            <div className="gh-dash__kpis">
                <div className="gh-kpi">
                    <span>Doanh thu</span>
                    <b>{fmtVnd(revenue)}</b>
                    {trend !== null && (
                        <small className={trend >= 0 ? 'up' : 'down'}>
                            {trend >= 0 ? '▲' : '▼'} {Math.abs(trend)}% so với 30 ngày trước
                        </small>
                    )}
                </div>
                <div className="gh-kpi">
                    <span>Đơn đã chốt</span>
                    <b>{in30.length}</b>
                    <small>Giá trị TB {fmtVnd(aov)}</small>
                </div>
                <a
                    className="gh-kpi gh-kpi--action"
                    href={link('requests?where[status][equals]=new')}
                >
                    <span>Lead mới chưa xử lý</span>
                    <b>{newLeads.totalDocs}</b>
                    <small>Tỷ lệ chốt 90 ngày: {conv}%</small>
                </a>
                <a
                    className="gh-kpi gh-kpi--action"
                    href={link('quotes?where[status][equals]=sent')}
                >
                    <span>Báo giá chờ khách</span>
                    <b>{quotesSent.totalDocs}</b>
                    <small>Xem danh sách →</small>
                </a>
            </div>

            <div className="gh-dash__grid">
                <div className="gh-card">
                    <h3>Doanh thu theo ngày</h3>
                    <div className="gh-bars" role="img" aria-label="Biểu đồ doanh thu 30 ngày">
                        {[...byDay.entries()].map(([d, v]) => (
                            <i
                                key={d}
                                style={{ height: `${Math.max(2, (v / maxDay) * 100)}%` }}
                                title={`${d.split('-').reverse().slice(0, 2).join('/')}: ${fmtVnd(v)}`}
                            />
                        ))}
                    </div>
                    <div className="gh-pay">
                        {[...byPay.entries()]
                            .sort((a, b) => b[1] - a[1])
                            .map(([k, v]) => (
                                <span key={k}>
                                    <b>{PAY_INFO[k]?.name || k}</b>{' '}
                                    {Math.round((v / Math.max(1, revenue)) * 100)}%
                                </span>
                            ))}
                    </div>
                </div>
                <div className="gh-card">
                    <h3>Việc cần xử lý</h3>
                    <ul className="gh-todo">
                        <li>
                            <a href={statusLink('pending_confirm')}>
                                Đơn COD chờ gọi xác nhận <b>{count('pending_confirm')}</b>
                            </a>
                        </li>
                        <li>
                            <a href={statusLink('paid')}>
                                Đã thanh toán – cần chuẩn bị hàng <b>{count('paid')}</b>
                            </a>
                        </li>
                        <li>
                            <a href={statusLink('deposit_paid')}>
                                Đã đặt cọc – cần lên lịch giao <b>{count('deposit_paid')}</b>
                            </a>
                        </li>
                        <li>
                            <a href={statusLink('processing')}>
                                Đang chuẩn bị – chờ giao <b>{count('processing')}</b>
                            </a>
                        </li>
                    </ul>
                </div>
                <div className="gh-card">
                    <h3>Bán chạy (90 ngày)</h3>
                    <table className="gh-table">
                        <tbody>
                            {topList.map(([name, t]) => (
                                <tr key={name}>
                                    <td>{name}</td>
                                    <td>
                                        {Math.round(t.qty * 100) / 100} {t.unit}
                                    </td>
                                    <td>{fmtVnd(t.amount)}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
                <div className="gh-card">
                    <h3>Tồn kho thấp (≤ 10)</h3>
                    {lowStock.docs.length ? (
                        <table className="gh-table">
                            <tbody>
                                {lowStock.docs.map((p) => (
                                    <tr key={p.id}>
                                        <td>
                                            <a href={link(`products/${p.id}`)}>{p.name}</a>
                                        </td>
                                        <td className={(p.stock || 0) <= 0 ? 'down' : ''}>
                                            {p.stock} {p.unit}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    ) : (
                        <p className="gh-muted">Không có sản phẩm nào sắp hết hàng.</p>
                    )}
                </div>
            </div>
        </section>
    )
}
