'use client'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useState, useTransition } from 'react'
import type { CatalogQuery, ProductView } from './queries'
import { COLORS, PRICE_RANGES, ROOMS } from '@/config/constants'
import { ProductCard } from './ProductCard'
import { Icon } from '@/components/ui/Sprite'

type ListKey = 'colors' | 'prices' | 'finishes' | 'origins'
const LIST_KEYS: Record<ListKey, string> = {
    colors: 'mau',
    prices: 'gia',
    finishes: 'be-mat',
    origins: 'xuat-xu',
}
const toggle = (a: string[], v: string) => (a.includes(v) ? a.filter((x) => x !== v) : [...a, v])

function Group({
    id,
    title,
    closed,
    onToggle,
    children,
}: {
    id: string
    title: string
    closed: string[]
    onToggle: (id: string) => void
    children: React.ReactNode
}) {
    return (
        <div className={`f-group ${closed.includes(id) ? 'is-closed' : ''}`}>
            <button onClick={() => onToggle(id)} aria-expanded={!closed.includes(id)}>
                {title} <Icon name="chev" />
            </button>
            <div className="f-body">{children}</div>
        </div>
    )
}
function Check({
    checked,
    onChange,
    label,
}: {
    checked: boolean
    onChange: () => void
    label: string
}) {
    return (
        <label className="check">
            <input type="checkbox" checked={checked} onChange={onChange} />
            {label}
        </label>
    )
}

/**
 * Product list. Filtering/sorting/pagination run on the SERVER (page.tsx → getCatalogPage);
 * this component only renders and updates the URL (shareable links / Back keeps the selection).
 */
export function Catalog({
    products,
    total,
    pages,
    page,
    facets,
    query,
}: {
    products: ProductView[]
    total: number
    pages: number
    page: number
    facets: { finishes: string[]; origins: string[] }
    query: CatalogQuery
}) {
    const router = useRouter(),
        pathname = usePathname(),
        sp = useSearchParams()
    const [pending, start] = useTransition()
    const [open, setOpen] = useState(false)
    const [closed, setClosed] = useState<string[]>(['origin'])
    const f = query

    const go = (mut: (q: URLSearchParams) => void, scroll = false) => {
        const q = new URLSearchParams(sp.toString())
        mut(q)
        const qs = q.toString()
        start(() => router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll }))
    }
    const setList = (k: ListKey, v: string[]) =>
        go((q) => {
            q.delete(LIST_KEYS[k])
            v.forEach((x) => q.append(LIST_KEYS[k], x))
            q.delete('trang')
        })
    const setRoom = (room: string) =>
        go((q) => {
            if (room) q.set('room', room)
            else q.delete('room')
            q.delete('trang')
        })
    const clearAll = () =>
        go((q) => {
            ;['room', 'trang', ...Object.values(LIST_KEYS)].forEach((k) => q.delete(k))
        })
    const setSort = (v: string) =>
        go((q) => {
            if (v === 'featured') q.delete('sap-xep')
            else q.set('sap-xep', v)
            q.delete('trang')
        })
    const setPage = (n: number) => {
        go((q) => {
            if (n > 1) q.set('trang', String(n))
            else q.delete('trang')
        })
        scrollTo({ top: 300, behavior: 'smooth' })
    }

    const chips: [string, string, () => void][] = [
        ...(f.room
            ? [
                  [
                      ROOMS.find((r) => r.id === f.room)?.name || f.room,
                      'room',
                      () => setRoom(''),
                  ] as [string, string, () => void],
              ]
            : []),
        ...f.colors.map(
            (c) =>
                [
                    COLORS.find((x) => x.id === c)?.name || c,
                    'c' + c,
                    () => setList('colors', toggle(f.colors, c)),
                ] as [string, string, () => void],
        ),
        ...f.prices.map(
            (c) =>
                [
                    PRICE_RANGES.find((x) => x.id === c)?.name || c,
                    'p' + c,
                    () => setList('prices', toggle(f.prices, c)),
                ] as [string, string, () => void],
        ),
        ...f.finishes.map(
            (c) =>
                [c, 'f' + c, () => setList('finishes', toggle(f.finishes, c))] as [
                    string,
                    string,
                    () => void,
                ],
        ),
        ...f.origins.map(
            (c) =>
                [c, 'o' + c, () => setList('origins', toggle(f.origins, c))] as [
                    string,
                    string,
                    () => void,
                ],
        ),
    ]
    const onToggle = (x: string) => setClosed(toggle(closed, x))
    // Compact pagination: 1 … 4 5 [6] 7 8 … 20
    const nums = Array.from({ length: pages }, (_, i) => i + 1).filter(
        (n) => n === 1 || n === pages || Math.abs(n - page) <= 2,
    )

    return (
        <div className="catalog">
            <div
                className={`scrim ${open ? 'is-on' : ''}`}
                onClick={() => setOpen(false)}
                style={{ zIndex: 85 }}
            />
            <aside className={`filters ${open ? 'is-open' : ''}`} aria-label="Bộ lọc">
                <div className="filters__head">
                    <h3>Bộ lọc</h3>
                    <button className="icon-btn" onClick={() => setOpen(false)} aria-label="Đóng">
                        <Icon name="close" className="" />
                    </button>
                </div>
                <Group closed={closed} onToggle={onToggle} id="room" title="Không gian">
                    {ROOMS.map((r) => (
                        <label key={r.id} className="check">
                            <input
                                type="radio"
                                name="room"
                                checked={f.room === r.id}
                                onChange={() => setRoom(r.id)}
                            />
                            {r.name}
                        </label>
                    ))}
                </Group>
                <Group closed={closed} onToggle={onToggle} id="color" title="Màu sắc">
                    <div className="color-dots">
                        {COLORS.map((c) => (
                            <button
                                key={c.id}
                                className={`color-dot ${f.colors.includes(c.id) ? 'is-active' : ''}`}
                                title={c.name}
                                aria-label={c.name}
                                aria-pressed={f.colors.includes(c.id)}
                                style={{ background: c.hex }}
                                onClick={() => setList('colors', toggle(f.colors, c.id))}
                            />
                        ))}
                    </div>
                </Group>
                <Group closed={closed} onToggle={onToggle} id="price" title="Khoảng giá">
                    {PRICE_RANGES.map((r) => (
                        <Check
                            key={r.id}
                            label={r.name}
                            checked={f.prices.includes(r.id)}
                            onChange={() => setList('prices', toggle(f.prices, r.id))}
                        />
                    ))}
                </Group>
                {facets.finishes.length > 0 && (
                    <Group closed={closed} onToggle={onToggle} id="finish" title="Bề mặt">
                        {facets.finishes.map((x) => (
                            <Check
                                key={x}
                                label={x}
                                checked={f.finishes.includes(x)}
                                onChange={() => setList('finishes', toggle(f.finishes, x))}
                            />
                        ))}
                    </Group>
                )}
                {facets.origins.length > 0 && (
                    <Group closed={closed} onToggle={onToggle} id="origin" title="Xuất xứ">
                        {facets.origins.map((x) => (
                            <Check
                                key={x}
                                label={x}
                                checked={f.origins.includes(x)}
                                onChange={() => setList('origins', toggle(f.origins, x))}
                            />
                        ))}
                    </Group>
                )}
                <div className="filters__foot">
                    <button className="btn btn--outline btn--sm btn--block" onClick={clearAll}>
                        Xóa bộ lọc
                    </button>
                    <button
                        className="btn btn--primary btn--sm btn--block only-mobile"
                        onClick={() => setOpen(false)}
                    >
                        {pending ? 'Đang lọc…' : `Xem ${total} sản phẩm`}
                    </button>
                </div>
            </aside>
            <div>
                <div className="toolbar">
                    <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                        <button
                            className="btn btn--outline btn--sm filter-toggle"
                            onClick={() => setOpen(true)}
                        >
                            <Icon name="filter" /> Bộ lọc{chips.length ? ` (${chips.length})` : ''}
                        </button>
                        <span className="muted" aria-live="polite">
                            {pending ? 'Đang lọc…' : `${total} sản phẩm`}
                        </span>
                    </div>
                    <div className="toolbar__right">
                        <select
                            className="select"
                            value={f.sort}
                            onChange={(e) => setSort(e.target.value)}
                            aria-label="Sắp xếp"
                        >
                            <option value="featured">Nổi bật</option>
                            <option value="new">Mới nhất</option>
                            <option value="price-asc">Giá: thấp → cao</option>
                            <option value="price-desc">Giá: cao → thấp</option>
                            <option value="name">Tên A–Z</option>
                        </select>
                    </div>
                </div>
                {chips.length > 0 && (
                    <div className="active-filters">
                        {chips.map(([t, k, fn]) => (
                            <button key={k} className="af" onClick={fn}>
                                {t} <Icon name="close" />
                            </button>
                        ))}
                    </div>
                )}
                <div className={`p-grid p-grid--3 ${pending ? 'is-pending' : ''}`}>
                    {products.length ? (
                        products.map((p) => <ProductCard key={p.id} p={p} />)
                    ) : (
                        <div className="empty" style={{ gridColumn: '1/-1' }}>
                            <h3>Không tìm thấy sản phẩm phù hợp</h3>
                            <p>Thử bỏ bớt bộ lọc hoặc liên hệ để được tư vấn mẫu tương tự.</p>
                        </div>
                    )}
                </div>
                {pages > 1 && (
                    <nav className="pagination" aria-label="Phân trang">
                        {page > 1 && (
                            <button onClick={() => setPage(page - 1)} aria-label="Trang trước">
                                ‹
                            </button>
                        )}
                        {nums.map((n, i) => (
                            <span key={n} style={{ display: 'contents' }}>
                                {i > 0 && n - nums[i - 1] > 1 && (
                                    <span className="pagination__gap">…</span>
                                )}
                                <button
                                    className={page === n ? 'is-active' : ''}
                                    aria-current={page === n ? 'page' : undefined}
                                    onClick={() => setPage(n)}
                                >
                                    {n}
                                </button>
                            </span>
                        ))}
                        {page < pages && (
                            <button onClick={() => setPage(page + 1)} aria-label="Trang sau">
                                ›
                            </button>
                        )}
                    </nav>
                )}
            </div>
        </div>
    )
}
