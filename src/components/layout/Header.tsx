'use client'
import Link from 'next/link'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { ROOMS } from '@/config/constants'
import type { CatView } from '@/features/catalog/queries'
import { bgImage, texture, type TexSpec } from '@/lib/texture'
import { fmt } from '@/lib/format'
import { useShop } from './Providers'
import { Icon } from '@/components/ui/Sprite'

const PROMO_TEX: TexSpec = { t: 'travertine', base: '#e4d4bb', dark: '#b89d79', seed: 13 }
type Hit = {
    slug: string
    name: string
    price: number
    unit: string
    img: string | null
    tex: TexSpec | null
    cat?: string
}
type Menu = 'products' | 'rooms' | null

export function Header({ cats }: { cats: CatView[] }) {
    const { settings: s, count, setCartOpen, openQuote } = useShop()
    const pathname = usePathname()
    const params = useSearchParams()
    const [scrolled, setScrolled] = useState(false)
    const [menu, setMenu] = useState<Menu>(null)
    const [nav, setNav] = useState(false)
    const [search, setSearch] = useState(false)
    const [bump, setBump] = useState(false)
    const lastCount = useRef(count)

    // URL change ⇒ close all menus (adjusted during render, no effect needed)
    const routeKey = `${pathname}?${params}`
    const [lastRoute, setLastRoute] = useState(routeKey)
    if (routeKey !== lastRoute) {
        setLastRoute(routeKey)
        setMenu(null)
        setNav(false)
        setSearch(false)
    }

    useEffect(() => {
        const f = () => setScrolled(scrollY > 10)
        f()
        addEventListener('scroll', f, { passive: true })
        return () => removeEventListener('scroll', f)
    }, [])
    useEffect(() => {
        if (count <= lastCount.current) {
            lastCount.current = count
            return
        }
        lastCount.current = count
        const on = setTimeout(() => setBump(true), 0),
            off = setTimeout(() => setBump(false), 320)
        return () => {
            clearTimeout(on)
            clearTimeout(off)
        }
    }, [count])
    useEffect(() => {
        document.body.style.overflow = nav || search ? 'hidden' : ''
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                setNav(false)
                setSearch(false)
                setMenu(null)
            }
        }
        addEventListener('keydown', onKey)
        return () => removeEventListener('keydown', onKey)
    }, [nav, search])

    const active = (p: string) =>
        pathname === p || pathname.startsWith(p + '/') ? 'is-active' : ''
    const tel = (s.hotline || '').replace(/\s/g, '')
    const shortHours = (s.hours || '').split('·')[0].trim()
    /** Opens on hover (mouse) or click/Enter (touch, keyboard); closes when focus leaves the menu */
    const menuProps = (id: Exclude<Menu, null>) => ({
        onMouseEnter: () => setMenu(id),
        onMouseLeave: () => setMenu(null),
        onBlur: (e: React.FocusEvent) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node)) setMenu(null)
        },
    })
    const toggle = (id: Exclude<Menu, null>) => (e: React.MouseEvent) => {
        if (menu !== id && matchMedia('(hover: none)').matches) {
            e.preventDefault()
            setMenu(id)
        }
    }

    return (
        <>
            <div className="topbar">
                <div className="container topbar__inner">
                    <div className="topbar__left">
                        <span className="hide-sm">
                            <Icon name="pin" />
                            {s.address}
                        </span>
                        {shortHours && (
                            <span className="hide-sm">
                                <Icon name="clock" />
                                {shortHours}
                            </span>
                        )}
                        {tel && (
                            <a className="only-mobile topbar__hot" href={`tel:${tel}`}>
                                <Icon name="phone" />
                                Gọi tư vấn <b>{s.hotline}</b>
                            </a>
                        )}
                        {!tel && <span className="only-mobile">Showroom: {s.address}</span>}
                    </div>
                    <div className="topbar__right">
                        <Link href="/lien-he" className="hide-sm">
                            Showroom
                        </Link>
                        <Link href="/du-an" className="hide-md hide-sm">
                            Dành cho nhà thầu & kiến trúc sư
                        </Link>
                        {tel && (
                            <a className="topbar__hot hide-sm" href={`tel:${tel}`}>
                                <Icon name="phone" />
                                Hotline <b>{s.hotline}</b>
                            </a>
                        )}
                    </div>
                </div>
            </div>

            <header className={`header ${scrolled ? 'is-scrolled' : ''}`}>
                <div className="container header__inner">
                    <button
                        className="icon-btn only-mobile"
                        onClick={() => setNav(true)}
                        aria-label="Mở menu"
                        aria-expanded={nav}
                    >
                        <Icon name="menu" className="" />
                    </button>
                    <Link href="/" className="logo" aria-label="GreenHabitat – Trang chủ">
                        <Icon name="leaf" className="logo__mark" />
                        <span className="logo__text">
                            <b>GreenHabitat</b>
                            <small>TNT Thịnh Phát</small>
                        </span>
                    </Link>
                    <nav className="nav" aria-label="Chính">
                        <div
                            className={`nav__item has-mega ${menu === 'products' ? 'is-open' : 'is-hidden'}`}
                            {...menuProps('products')}
                        >
                            <Link
                                href="/san-pham"
                                onClick={toggle('products')}
                                onFocus={() => setMenu('products')}
                                aria-haspopup="true"
                                aria-expanded={menu === 'products'}
                                className={!params.get('room') ? active('/san-pham') : ''}
                            >
                                Sản phẩm <Icon name="chev" />
                            </Link>
                            <div className="mega">
                                <div className="mega__inner">
                                    {cats.map((c) => (
                                        <Link
                                            key={c.id}
                                            className="mega__cat"
                                            href={`/san-pham?cat=${c.slug}`}
                                        >
                                            <span
                                                className="thumb"
                                                style={{ backgroundImage: bgImage(c.img, c.tex) }}
                                            />
                                            <div>
                                                <b>{c.name}</b>
                                                <span>{c.short}</span>
                                            </div>
                                        </Link>
                                    ))}
                                    <Link
                                        className="mega__promo"
                                        href="/san-pham"
                                        style={{ backgroundImage: texture(PROMO_TEX) }}
                                    >
                                        <p className="eyebrow eyebrow--light">Mới · 2026</p>
                                        <h4>Bộ sưu tập Terra</h4>
                                        <span className="link">
                                            Khám phá <Icon name="arrow" />
                                        </span>
                                    </Link>
                                </div>
                            </div>
                        </div>
                        <div
                            className={`nav__item has-mega ${menu === 'rooms' ? 'is-open' : 'is-hidden'}`}
                            {...menuProps('rooms')}
                        >
                            <Link
                                href={`/san-pham?room=${ROOMS[0].id}`}
                                onClick={toggle('rooms')}
                                onFocus={() => setMenu('rooms')}
                                aria-haspopup="true"
                                aria-expanded={menu === 'rooms'}
                                className={params.get('room') ? 'is-active' : ''}
                            >
                                Không gian <Icon name="chev" />
                            </Link>
                            <div className="mega">
                                <div className="mega__inner mega__inner--rooms">
                                    {ROOMS.map((r) => (
                                        <Link
                                            key={r.id}
                                            className="mega__room"
                                            href={`/san-pham?room=${r.id}`}
                                        >
                                            <span
                                                className="thumb"
                                                style={{ backgroundImage: texture(r.tex) }}
                                            />
                                            <b>{r.name}</b>
                                            <span>{r.desc}</span>
                                        </Link>
                                    ))}
                                </div>
                            </div>
                        </div>
                        <Link href="/du-an" className={active('/du-an')}>
                            Dự án
                        </Link>
                        <Link href="/gioi-thieu" className={active('/gioi-thieu')}>
                            Về chúng tôi
                        </Link>
                        <Link href="/lien-he" className={active('/lien-he')}>
                            Liên hệ
                        </Link>
                    </nav>
                    <div className="header__actions">
                        <button
                            className="icon-btn"
                            onClick={() => setSearch(true)}
                            aria-label="Tìm kiếm"
                        >
                            <Icon name="search" className="" />
                        </button>
                        <Link
                            className="icon-btn hide-sm"
                            href="/yeu-thich"
                            aria-label="Sản phẩm yêu thích"
                        >
                            <Icon name="heart" className="" />
                        </Link>
                        <Link
                            className="icon-btn hide-sm"
                            href="/tai-khoan"
                            aria-label="Tra cứu đơn hàng"
                        >
                            <Icon name="user" className="" />
                        </Link>
                        <button
                            className="icon-btn cart-btn"
                            onClick={() => setCartOpen(true)}
                            aria-label={`Giỏ hàng (${count})`}
                        >
                            <Icon name="bag" className="" />
                            <span className={`cart-count ${bump ? 'bump' : ''}`} data-n={count}>
                                {count}
                            </span>
                        </button>
                        <button
                            className="btn btn--primary btn--sm hide-md"
                            onClick={() => openQuote({ mode: 'quote' })}
                        >
                            Nhận báo giá
                        </button>
                    </div>
                </div>
            </header>

            <div
                className={`scrim ${nav || search ? 'is-on' : ''}`}
                onClick={() => {
                    setNav(false)
                    setSearch(false)
                }}
            />
            <aside
                className={`drawer drawer--left ${nav ? 'is-open' : ''}`}
                aria-label="Menu"
                aria-hidden={!nav}
                inert={!nav}
            >
                <div className="drawer__head">
                    <Link href="/" className="logo">
                        <Icon name="leaf" className="logo__mark" />
                        <span className="logo__text">
                            <b>GreenHabitat</b>
                        </span>
                    </Link>
                    <button className="icon-btn" onClick={() => setNav(false)} aria-label="Đóng">
                        <Icon name="close" className="" />
                    </button>
                </div>
                <nav className="mnav">
                    <Link href="/san-pham">
                        Tất cả sản phẩm <Icon name="arrow" />
                    </Link>
                    <div className="sub">
                        {cats.map((c) => (
                            <Link key={c.id} href={`/san-pham?cat=${c.slug}`}>
                                {c.name}
                            </Link>
                        ))}
                    </div>
                    <span className="mnav__label">Không gian</span>
                    <div className="sub">
                        {ROOMS.map((r) => (
                            <Link key={r.id} href={`/san-pham?room=${r.id}`}>
                                {r.name}
                            </Link>
                        ))}
                    </div>
                    <Link href="/du-an">Dự án</Link>
                    <Link href="/gioi-thieu">Về chúng tôi</Link>
                    <Link href="/lien-he">Liên hệ</Link>
                    <Link href="/yeu-thich">Yêu thích</Link>
                    <Link href="/tai-khoan">Tra cứu đơn hàng</Link>
                </nav>
                <div style={{ padding: 24 }}>
                    <button
                        className="btn btn--primary btn--block"
                        onClick={() => {
                            setNav(false)
                            openQuote({ mode: 'quote' })
                        }}
                    >
                        Nhận báo giá
                    </button>
                    {tel && (
                        <a
                            className="btn btn--outline btn--block"
                            style={{ marginTop: 10 }}
                            href={`tel:${tel}`}
                        >
                            <Icon name="phone" /> {s.hotline}
                        </a>
                    )}
                </div>
            </aside>
            {search && <SearchOverlay onClose={() => setSearch(false)} />}
        </>
    )
}

function SearchOverlay({ onClose }: { onClose: () => void }) {
    const router = useRouter()
    const [q, setQ] = useState('')
    const [hits, setHits] = useState<Hit[] | null>(null)
    const [open, setOpen] = useState(false)
    const [loading, setLoading] = useState(false)
    useEffect(() => {
        const id = requestAnimationFrame(() => setOpen(true))
        return () => cancelAnimationFrame(id)
    }, [])
    useEffect(() => {
        const term = q.trim()
        const ctrl = new AbortController()
        const t = setTimeout(
            async () => {
                if (!term) {
                    setHits(null)
                    setLoading(false)
                    return
                }
                setLoading(true)
                try {
                    const r = await fetch(`/api/shop/search?q=${encodeURIComponent(term)}`, {
                        signal: ctrl.signal,
                    }).then((x) => x.json())
                    setHits(r.docs || [])
                } catch {
                    /* aborted */
                } finally {
                    if (!ctrl.signal.aborted) setLoading(false)
                }
            },
            term ? 200 : 0,
        )
        return () => {
            clearTimeout(t)
            ctrl.abort()
        }
    }, [q])
    return (
        <div
            className={`search-overlay ${open ? 'is-open' : ''}`}
            role="dialog"
            aria-modal="true"
            aria-label="Tìm kiếm"
        >
            <div className="container">
                <div style={{ display: 'flex', justifyContent: 'flex-end', paddingTop: 16 }}>
                    <button className="icon-btn" onClick={onClose} aria-label="Đóng tìm kiếm">
                        <Icon name="close" className="" />
                    </button>
                </div>
                <form
                    className="search-box"
                    role="search"
                    onSubmit={(e) => {
                        e.preventDefault()
                        if (q.trim()) router.push(`/san-pham?q=${encodeURIComponent(q.trim())}`)
                    }}
                >
                    <Icon name="search" className="" />
                    <input
                        autoFocus
                        value={q}
                        onChange={(e) => setQ(e.target.value)}
                        placeholder="Tìm gạch, đá, sàn gỗ, lavabo, mã sản phẩm…"
                        autoComplete="off"
                        aria-label="Từ khóa"
                        enterKeyHint="search"
                    />
                </form>
                {hits === null ? (
                    <div className="search-hints">
                        <span className="muted">Tìm nhiều:</span>
                        {['Terrazzo', 'Marble', 'San go', 'Lavabo', 'Zellige', 'Microcement'].map(
                            (t) => (
                                <button
                                    key={t}
                                    className="chip-btn chip-btn--plain"
                                    onClick={() => setQ(t)}
                                >
                                    {t}
                                </button>
                            ),
                        )}
                    </div>
                ) : hits.length ? (
                    <>
                        <div className="search-results">
                            {hits.map((h) => (
                                <Link key={h.slug} className="sr-item" href={`/san-pham/${h.slug}`}>
                                    <span
                                        className="t"
                                        style={{ backgroundImage: bgImage(h.img, h.tex) }}
                                    />
                                    <div>
                                        <b style={{ fontWeight: 500 }}>{h.name}</b>
                                        <div className="muted" style={{ fontSize: 13 }}>
                                            {h.cat ? `${h.cat} · ` : ''}
                                            {fmt(h.price)}/{h.unit}
                                        </div>
                                    </div>
                                </Link>
                            ))}
                        </div>
                        <p style={{ padding: '8px 0 32px' }}>
                            <Link
                                className="link"
                                href={`/san-pham?q=${encodeURIComponent(q.trim())}`}
                            >
                                Xem tất cả kết quả <Icon name="arrow" />
                            </Link>
                        </p>
                    </>
                ) : (
                    !loading && (
                        <p className="muted" style={{ padding: '24px 0 40px' }}>
                            Không tìm thấy kết quả cho “{q}”. Thử từ khóa khác hoặc{' '}
                            <Link className="link" href="/lien-he">
                                nhờ chúng tôi tư vấn
                            </Link>
                            .
                        </p>
                    )
                )}
            </div>
        </div>
    )
}
