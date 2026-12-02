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

/** Stroke icons (24×24, lucide-style) used on the dashboard */
const ICONS = {
    revenue: 'M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6',
    orders: 'M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4zM3 6h18M16 10a4 4 0 0 1-8 0',
    leads: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75',
    quotes: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M16 13H8M16 17H8M10 9H8',
    plus: 'M12 5v14M5 12h14',
    external: 'M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6',
    arrow: 'M5 12h14M12 5l7 7-7 7',
} as const

function Svg({ name }: { name: keyof typeof ICONS }) {
    return (
        <svg
            viewBox="0 0 24 24"
            width="18"
            height="18"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
        >
            <path d={ICONS[name]} />
        </svg>
    )
}

const dm = (d: string) => d.split('-').reverse().slice(0, 2).join('/')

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
    const dayList = [...byDay.entries()]
    const payList = [...byPay.entries()].sort((a, b) => b[1] - a[1])
    const todos = [
        { s: 'pending_confirm', label: 'Đơn COD chờ gọi xác nhận', tone: 'warn' },
        { s: 'paid', label: 'Đã thanh toán – cần chuẩn bị hàng', tone: 'ok' },
        { s: 'deposit_paid', label: 'Đã đặt cọc – cần lên lịch giao', tone: 'info' },
        { s: 'processing', label: 'Đang chuẩn bị – chờ giao', tone: 'muted' },
    ]
    return (
        <section className="gh-dash" aria-label="Tổng quan bán hàng">
            <header className="gh-dash__head">
                <div>
                    <p className="gh-crumb">GreenHabitat / Bảng điều khiển</p>
                    <h1>Tổng quan bán hàng</h1>
                    <p className="gh-muted">Số liệu 30 ngày gần nhất, cập nhật mỗi lần tải trang</p>
                </div>
                <div className="gh-dash__actions">
                    <a className="gh-btn gh-btn--ghost" href="/" target="_blank" rel="noreferrer">
                        <Svg name="external" /> Xem website
                    </a>
                    <a className="gh-btn gh-btn--ghost" href={link('products/create')}>
                        <Svg name="plus" /> Sản phẩm
                    </a>
                    <a className="gh-btn" href={link('quotes/create')}>
                        <Svg name="plus" /> Tạo báo giá
                    </a>
                </div>
            </header>

            <div className="gh-dash__kpis">
                <div className="gh-kpi">
                    <i className="gh-kpi__icon gh-tone--green">
                        <Svg name="revenue" />
                    </i>
                    <span>Doanh thu</span>
                    <b>{fmtVnd(revenue)}</b>
                    {trend !== null ? (
                        <small>
                            <em
                                className={
                                    trend >= 0 ? 'gh-chip gh-chip--up' : 'gh-chip gh-chip--down'
                                }
                            >
                                {trend >= 0 ? '▲' : '▼'} {Math.abs(trend)}%
                            </em>{' '}
                            so với 30 ngày trước
                        </small>
                    ) : (
                        <small>Chưa có kỳ trước để so sánh</small>
                    )}
                </div>
                <a className="gh-kpi gh-kpi--action" href={link('orders')}>
                    <i className="gh-kpi__icon gh-tone--blue">
                        <Svg name="orders" />
                    </i>
                    <span>Đơn đã chốt</span>
                    <b>{in30.length}</b>
                    <small>Giá trị TB {fmtVnd(aov)}</small>
                </a>
                <a
                    className="gh-kpi gh-kpi--action"
                    href={link('requests?where[status][equals]=new')}
                >
                    <i className="gh-kpi__icon gh-tone--clay">
                        <Svg name="leads" />
                    </i>
                    <span>Lead mới chưa xử lý</span>
                    <b>{newLeads.totalDocs}</b>
                    <small>Tỷ lệ chốt 90 ngày: {conv}%</small>
                </a>
                <a
                    className="gh-kpi gh-kpi--action"
                    href={link('quotes?where[status][equals]=sent')}
                >
                    <i className="gh-kpi__icon gh-tone--violet">
                        <Svg name="quotes" />
                    </i>
                    <span>Báo giá chờ khách</span>
                    <b>{quotesSent.totalDocs}</b>
                    <small>Xem danh sách →</small>
                </a>
            </div>

            <div className="gh-dash__grid">
                <div className="gh-card gh-card--chart">
                    <div className="gh-card__head">
                        <h3>Doanh thu theo ngày</h3>
                        <span className="gh-muted">{fmtVnd(revenue)} · 30 ngày</span>
                    </div>
                    <div className="gh-bars" role="img" aria-label="Biểu đồ doanh thu 30 ngày">
                        {dayList.map(([d, v]) => (
                            <i
                                key={d}
                                style={{ height: `${Math.max(2, (v / maxDay) * 100)}%` }}
                                title={`${dm(d)}: ${fmtVnd(v)}`}
                            />
                        ))}
                    </div>
                    <div className="gh-bars__axis">
                        <span>{dm(dayList[0][0])}</span>
                        <span>{dm(dayList[14][0])}</span>
                        <span>{dm(dayList[29][0])}</span>
                    </div>
                    {payList.length > 0 && (
                        <ul className="gh-pay">
                            {payList.map(([k, v]) => {
                                const pct = Math.round((v / Math.max(1, revenue)) * 100)
                                return (
                                    <li key={k}>
                                        <span>{PAY_INFO[k]?.name || k}</span>
                                        <i>
                                            <i style={{ width: `${pct}%` }} />
                                        </i>
                                        <b>{pct}%</b>
                                    </li>
                                )
                            })}
                        </ul>
                    )}
                </div>
                <div className="gh-card">
                    <div className="gh-card__head">
                        <h3>Việc cần xử lý</h3>
                        <a className="gh-link" href={link('orders')}>
                            Tất cả đơn <Svg name="arrow" />
                        </a>
                    </div>
                    <ul className="gh-todo">
                        {todos.map((t) => (
                            <li key={t.s}>
                                <a href={statusLink(t.s)}>
                                    <i className={`gh-dot gh-dot--${t.tone}`} />
                                    <span>{t.label}</span>
                                    <b>{count(t.s)}</b>
                                </a>
                            </li>
                        ))}
                    </ul>
                </div>
                <div className="gh-card">
                    <div className="gh-card__head">
                        <h3>Bán chạy</h3>
                        <span className="gh-muted">90 ngày</span>
                    </div>
                    {topList.length ? (
                        <table className="gh-table">
                            <thead>
                                <tr>
                                    <th>Sản phẩm</th>
                                    <th>Số lượng</th>
                                    <th>Doanh thu</th>
                                </tr>
                            </thead>
                            <tbody>
                                {topList.map(([name, t], i) => (
                                    <tr key={name}>
                                        <td>
                                            <span className="gh-rank">{i + 1}</span>
                                            {name}
                                        </td>
                                        <td>
                                            {Math.round(t.qty * 100) / 100} {t.unit}
                                        </td>
                                        <td>{fmtVnd(t.amount)}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    ) : (
                        <p className="gh-muted">Chưa có đơn hàng trong 90 ngày.</p>
                    )}
                </div>
                <div className="gh-card">
                    <div className="gh-card__head">
                        <h3>Tồn kho thấp</h3>
                        <span className="gh-muted">≤ 10</span>
                    </div>
                    {lowStock.docs.length ? (
                        <table className="gh-table">
                            <thead>
                                <tr>
                                    <th>Sản phẩm</th>
                                    <th>Tồn</th>
                                </tr>
                            </thead>
                            <tbody>
                                {lowStock.docs.map((p) => (
                                    <tr key={p.id}>
                                        <td>
                                            <a href={link(`products/${p.id}`)}>{p.name}</a>
                                        </td>
                                        <td>
                                            <em
                                                className={
                                                    (p.stock || 0) <= 0
                                                        ? 'gh-chip gh-chip--down'
                                                        : 'gh-chip gh-chip--warn'
                                                }
                                            >
                                                {p.stock} {p.unit}
                                            </em>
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
            <h2 className="gh-dash__section">Danh mục quản lý</h2>
        </section>
    )
}
